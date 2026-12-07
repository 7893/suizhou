export const daylightPaper = ["#efeeeb", "#e3e4e4"] as const;

// The contour data stores the original pigments. Apply the daylight palette
// to both the large washes and the pressure strokes that cross their edges.
export const daylightPigments: Readonly<Record<string, string>> = {
	"#2b2825": "#2b2d2e",
	"#fdf5e5": "#f8fafb",
	"#aa5e42": "#a06457",
	"#2c2822": "#2b2e2f",
	"#fcf1db": "#f6f8f9",
	"#faf0dd": "#f2f5f6",
	"#51483e": "#4b5153",
	"#2d2923": "#2b2e30",
	"#6a6354": "#5d6263",
	"#dbd0bb": "#c8cdcf",
	"#f9eed8": "#f0f3f4",
	"#344756": "#3b4f5e",
	"#78848c": "#76838e",
	"#b69254": "#b08e52",
	"#232628": "#232628",
	"#2b465e": "#2b465e",
	"#c29648": "#c29648",
	"#9c4e41": "#9c4e41",
	"#f8fafb": "#f8fafb",
	"#e7ecef": "#e7ecef",
};
