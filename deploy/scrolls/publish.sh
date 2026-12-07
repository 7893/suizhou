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

staged_gz=$(sudo -n mktemp "$scrolls/.root.txt.gz.XXXXXXXX")
staged=$(sudo -n mktemp "$scrolls/.root.txt.XXXXXXXX")
trap 'sudo -n rm -f "$staged" "$staged_gz"' EXIT
base64 -d <<'SCROLL_GZ_B64' | sudo -n tee "$staged_gz" >/dev/null
H4sIAAAAAAAC/71XzW7TQBC++xV62TOSV8T5KVUepVKSF/ArrELhABKikDoVlVNxSZEAlT9ZEK5c
eQurLvJbsOvYzszurNf5UaOJ43hn1vN9882u7bHic3TafTLsD4PeIBxzX4xGwufjo9PHoT4mRoKX
1xs+VUi/G2bLjyy7jlkef2L54qmK9bQ7clH/6YTp5YU0MJpezurp+vLfW2n0MBUt+FibvWlqPKYj
Bb5/fllJqOfoh9n58v79efbmc75Y5NdXNXYI3pKdCbUCZ0AQYnf+dEbaFBdB/HfzIvudZKsPsr73
715vIEKME8EdZeIcjs6/S2sQyO4lNCv598r02AwPe+qk0+2ESsBSv6zwBgTcrV7m8c+71TSLY4De
pKAJoJiYvTYRTZxRrSDWLeuRpdLvqrFVDFMN7x+0OWmpGY3l7QUAKceaQqv4yZa9hRsbsxmE3Pdl
s/o+va50jk/kFD8w/n3gr0PaIDbVKpQkQeKizkig9EunwXFoy60Ywqj2B9VKx5j89NWMqS9jXKBu
r4UIE75No6lxF6TvNa7C7QtE93DgNHwqmTPpwBh1SoVtkEaJPFJgDciVM0b9oKAx7OhMXUE/AD+N
dG2t8U5J1PZwm9GPExYQ4AfuOWovSqNnENdy26GgJ1ea+c1hZiSXglvAG7KKPXuxnfsLXSvXdmNf
BwfV+qTrGHcO5C56vq3hx4YTSFHS+ljJr3HZbRKfp0HUGZIE1ke3X5uqKahGmSi6LSsV0S4leYne
mq3OE53CQsclbMIM1pCSqmeCmVVrvXJ2h8cFRRn5AlBxh6grlwj3Swoi8ZutSd02/4oruAuLLpEd
WIA7LRU42tSl40XCrmB3n2rucLcAuTcxFTh5CBp4sEZbqCBJeVSg8f4DRvq+0mYQAAA=
SCROLL_GZ_B64
sudo -n gzip -dc "$staged_gz" | sudo -n tee "$staged" >/dev/null
sudo -n chmod 0644 "$staged" "$staged_gz"
sudo -n mv -f "$staged" "$scrolls/root.txt"
sudo -n mv -f "$staged_gz" "$scrolls/root.txt.gz"
