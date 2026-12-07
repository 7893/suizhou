"""Fit multiple scales of pressure-shaped vector marks to the Temple scroll."""

import argparse
import json
import math
from pathlib import Path

import cv2
import numpy as np
from PIL import Image
import torch


LUMINANCE = np.array([.23, .64, .13], dtype=np.float32)
PALETTE = ((45, 41, 35), (106, 99, 84), (249, 238, 216), (219, 208, 187))
# Broad ink deposits, surface-following stroke groups, and dry broken accents.
SCALES = ((26, 16, 34, 8.8, 140), (17, 8, 22, 4.9, 220), (12, 5, 13, 2.1, 255))


def blur(field, scale):
    return cv2.GaussianBlur(field, (0, 0), scale)


def ramp(a, b, field):
    t = np.clip((field - a) / (b - a), 0, 1)
    return t*t*(3-2*t)


def paint_mask(shape, points, width):
    mask = np.zeros(shape, dtype=np.float32)
    cv2.polylines(mask, [np.asarray(points,dtype=np.int32)], False, 1, width, cv2.LINE_AA)
    return blur(mask, max(3, width *.21))


def fields(approved, before):
    target = approved @ LUMINANCE
    current = before @ LUMINANCE
    h, w = target.shape
    yy, xx = np.mgrid[:h, :w].astype(np.float32)
    trunk = np.maximum(
        paint_mask(target.shape, [(104,529),(120,464),(158,380),(193,308),(235,222),(261,173)], 90),
        paint_mask(target.shape, [(240,524),(300,444),(329,391),(385,364),(440,355)], 59),
    )
    stone_outline = ramp(482, 559, yy)*(1-ramp(505, 651, xx))
    canopy_outline = (1-ramp(369, 505, yy)) * (1-ramp(485, 643, xx)) * (1-ramp(.48,.80,target))
    tones = ramp(.17,.40,target) * (1-ramp(.78,.91,target))
    canopy = canopy_outline * (1 - trunk*.78)
    strength = np.clip(trunk*.92+stone_outline*.89+canopy*.69,0,1)*tones
    reference_broad = blur(target,2.5) - blur(target,11)
    reference_mid = blur(target,.83) - blur(target,3.4)
    reference_fine = target - blur(target,1.05)

    # Enhance contrast already supported by the wood grain and stone instead of
    # moving the boundary between the reserved snow and the deep ink.
    drawing = current + strength * (
        .73*np.clip(target-current, -.11, .11)
        + .64*np.clip(reference_broad,-.085,.085)
        + .94*np.clip(reference_mid,-.065,.065)
        + .72*np.clip(reference_fine,-.045,.045)
    )
    drawing = np.clip(drawing,.14,.97)

    smooth = blur(target,1.8)
    gy,gx = np.gradient(smooth)
    gxx,gyy,gxy=blur(gx*gx,3.4),blur(gy*gy,3.4),blur(gx*gy,3.4)
    gradient_angle=.5*np.arctan2(2*gxy,gxx-gyy)+math.pi/2
    # Where the structure tensor is weak, keep the regional brush direction.
    regional = np.where(trunk>.33, -1.09, np.where(stone_outline>.35, -.19, -.34))
    anisotropy=np.sqrt((gxx-gyy)**2+4*gxy*gxy)
    direction = np.where(anisotropy>.00032,gradient_angle,regional)
    return current,drawing,strength,direction


def seed_points(error, strength, spacing, limit):
    height,width=error.shape
    seeds=[]
    salience=np.abs(error)*strength
    for top in range(0,height,spacing):
        for left in range(0,width,spacing):
            block=salience[top:top+spacing,left:left+spacing]
            where=np.unravel_index(np.argmax(block),block.shape)
            if block[where]>.009:
                seeds.append((float(block[where]),top+where[0],left+where[1]))
    return [(y,x) for _,y,x in sorted(seeds,reverse=True)[:limit]]


def optimize(approved,before,device):
    current,desired,support,orientation=fields(approved,before)
    state=torch.as_tensor(current.copy(),device=device)
    goal=torch.as_tensor(desired,device=device)
    mask=torch.as_tensor(support,device=device)
    colors = torch.as_tensor(np.asarray(PALETTE)@LUMINANCE/255,
                            dtype=torch.float32,device=device)
    stroke_rows=[]
    for spacing,ll,lh,brush_width,limit in SCALES:
        seeds=seed_points(state.cpu().numpy()-desired,support,spacing,limit)
        offsets,lengths,bends=torch.meshgrid(
            torch.tensor([-.25,0.,.25],device=device),
            torch.tensor([float(ll),(ll+lh)*.5,float(lh)],device=device),
            torch.tensor([-.12,0.,.12],device=device),
            indexing="ij",
        )
        lengths,bends,offsets=[v.reshape(-1) for v in (lengths,bends,offsets)]
        widths=torch.where(lengths < (ll+lh)*.5,brush_width*.71,brush_width).reshape(-1,1,1)
        limit_radius=math.ceil(lh*.68+brush_width+3)
        kept=0
        without=state.clone()
        for y,x in seeds:
            x0,x1=max(0,x-limit_radius),min(state.shape[1],x+limit_radius+1)
            y0,y1=max(0,y-limit_radius),min(state.shape[0],y+limit_radius+1)
            yy,xx=torch.meshgrid(torch.arange(y0,y1,device=device,dtype=torch.float32)+.5-y,
                                 torch.arange(x0,x1,device=device,dtype=torch.float32)+.5-x,indexing="ij")
            angle=offsets+float(orientation[y,x])
            cosine,sine=angle.cos()[:,None,None],angle.sin()[:,None,None]
            along=xx*cosine+yy*sine
            across=-xx*sine+yy*cosine
            t=(along/lengths[:,None,None]+.5).clamp(0,1)
            bow=4*t*(1-t)*bends[:,None,None]*lengths[:,None,None]
            cap=(along.abs()-lengths[:,None,None]*.5).clamp_min(0)
            distance=((across-bow).square()+cap.square()+.0001).sqrt()
            pressure=.29+.71*(math.pi*t).sin().clamp_min(.001).sqrt()
            cover=torch.sigmoid(4.4*(widths*.5*pressure-distance))
            local=state[y0:y1,x0:x1]
            residual=(goal[y0:y1,x0:x1]-local)
            area=mask[y0:y1,x0:x1]
            weight=.18+.82*area
            axis=cover[None,...]*(colors[:,None,None,None]-local)
            inner=(axis*(residual*weight)).sum(dim=(-2,-1))
            magnitude=(axis.square()*weight).sum(dim=(-2,-1))+.001
            opacity=(inner/magnitude).clamp(0,.49)
            # Penalize paint that drifts out of the selected surfaces.
            stray=(cover*(1-area).square()).sum(dim=(-2,-1))*.00023
            improvement=2*opacity*inner-opacity.square()*magnitude-opacity*stray
            selection=int(improvement.argmax())
            pigment,shape=divmod(selection,len(lengths))
            alpha=float(opacity[pigment,shape])
            if alpha<.11 or float(improvement[pigment,shape])<.007:
                continue
            state[y0:y1,x0:x1] += axis[pigment,shape]*alpha
            kept+=1
            half=float(lengths[shape])*.5
            radius=float(bends[shape]*lengths[shape])*2
            a=float(angle[shape])
            c,s=math.cos(a),math.sin(a)
            path=[x-c*half,y-s*half,x-s*radius,y+c*radius,x+c*half,y+s*half]
            color=PALETTE[pigment]
            stroke_rows.append([
                *[round(v,2) for v in path],round(float(widths[shape,0,0]),2),
                round(alpha,3),"#"+"".join(f"{v:02x}" for v in color),
            ])
        motion=(state-without).abs()*255
        print(f"Widest brush {brush_width:g}: {kept} strokes, {int((motion>=6).sum())} pixels above 6 levels",flush=True)
    visible=(state-torch.as_tensor(current,device=device)).abs()*255
    print(f"Pixels changed by at least six levels: {int((visible>=6).sum())}",flush=True)
    return stroke_rows


def write_data(rows,path):
    lines=[
        "// Generated by scripts/fit-tiantan-strokes.py on NVIDIA Tesla T4.",
        "// Quadratic control points, brush width, opacity, and pigment.",
        "export const texturedStrokes = [",
    ]
    lines.extend("\t"+json.dumps(row)+"," for row in rows)
    lines.extend(["] as const;",""])
    path.write_text("\n".join(lines),encoding="utf-8")
    print(f"Exported {len(rows)} vector strokes",flush=True)


if __name__=="__main__":
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("approved",type=Path)
    parser.add_argument("canvas",type=Path)
    parser.add_argument("output",type=Path)
    parser.add_argument("--pilot-cpu",action="store_true")
    args=parser.parse_args()
    if not torch.cuda.is_available() and not args.pilot_cpu:
        raise RuntimeError("The production fitting pass requires a CUDA runtime.")
    device=torch.device("cpu" if args.pilot_cpu else "cuda")
    if device.type=="cuda":
        print("CUDA device:",torch.cuda.get_device_name(device),flush=True)
    else:
        torch.set_num_threads(4)
        print("CPU pilot",flush=True)
    approved=np.asarray(Image.open(args.approved).convert("RGB"),dtype=np.float32)/255
    canvas=np.asarray(Image.open(args.canvas).convert("RGB"),dtype=np.float32)/255
    if approved.shape != canvas.shape:
        raise ValueError("Approved and rendered crop dimensions differ.")
    write_data(optimize(approved,canvas,device),args.output)
