#!/bin/sh
set -eu

scrolls=/var/www/suizhou/scrolls
archive=$scrolls/hidden
sudo -n install -d -m 0700 "$archive"

if ! sudo -n test -e "$archive/root.txt"; then
    sudo -n cp -p "$scrolls/root.txt" "$archive/root.txt"
fi

for scene in ink city coast; do
    scroll=$scrolls/$scene.txt
    if [ -f "$scroll" ]; then
        sudo -n mv -n "$scroll" "$archive/$scene.txt"
        if [ -e "$scroll" ]; then
            printf 'Could not archive %s without overwriting an existing copy.\n' "$scroll" >&2
            exit 1
        fi
    fi
done

staged=$(sudo -n mktemp "$scrolls/.root.txt.XXXXXXXX")
trap 'sudo -n rm -f "$staged"' EXIT
sudo -n tee "$staged" >/dev/null <<'POEM'

    桐 叶 落 京 街
    归 车 候 晚 晴

            —— 三零一四

POEM
sudo -n chmod 0644 "$staged"
sudo -n mv -f "$staged" "$scrolls/root.txt"
