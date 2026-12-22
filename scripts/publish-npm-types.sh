#!/usr/bin/env bash
# Publishes the npm package in the given directory, unless its version is already on npm.
# Prereleases get the `beta` tag. A release older than the current `latest` gets
# `latest-<major>.<minor>`, so a patch on an old line does not move `latest` back.
set -euo pipefail

cd "$1"
name=$(node -p "require('./package.json').name")
version=$(node -p "require('./package.json').version")

if [[ -n "$(npm view "$name@$version" version 2>/dev/null || true)" ]]; then
    echo "$name@$version is already published"
    exit 0
fi

if [[ "$version" == *-* ]]; then
    tag=beta
else
    latest=$(npm view "$name" dist-tags.latest 2>/dev/null || true)
    newest=$(printf '%s\n%s\n' "$latest" "$version" | sort -V | tail -n 1)
    if [[ -z "$latest" || "$latest" == *-* || "$newest" == "$version" ]]; then
        tag=latest
    else
        tag="latest-${version%.*}"
    fi
fi

echo "Publishing $name@$version with tag $tag"
npm publish --tag "$tag" --ignore-scripts
