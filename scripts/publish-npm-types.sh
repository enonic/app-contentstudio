#!/usr/bin/env bash
# Publishes the npm package in the given directory, unless its version is already on npm.
# Prereleases get the `beta` tag. A release older than the current `latest` gets
# `latest-<major>.<minor>`, so a patch on an old line does not move `latest` back.
# A failed registry lookup aborts the publish: only E404 means "not on npm yet".
set -euo pipefail

npm_view() {
    local out err
    err=$(mktemp)
    if out=$(npm view "$@" 2>"$err"); then
        rm -f "$err"
        printf '%s' "$out"
    elif grep -q E404 "$err"; then
        rm -f "$err"
    else
        cat "$err" >&2
        rm -f "$err"
        echo "npm view $* failed, not publishing" >&2
        exit 1
    fi
}

cd "$1"
name=$(node -p "require('./package.json').name")
version=$(node -p "require('./package.json').version")

published=$(npm_view "$name@$version" version)
if [[ -n "$published" ]]; then
    echo "$name@$version is already published"
    exit 0
fi

if [[ "$version" == *-* ]]; then
    tag=beta
else
    latest=$(npm_view "$name" dist-tags.latest)
    newest=$(printf '%s\n%s\n' "$latest" "$version" | sort -V | tail -n 1)
    if [[ -z "$latest" || "$latest" == *-* || "$newest" == "$version" ]]; then
        tag=latest
    else
        tag="latest-${version%.*}"
    fi
fi

echo "Publishing $name@$version with tag $tag"
npm publish --tag "$tag" --ignore-scripts
