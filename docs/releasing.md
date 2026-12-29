# Release Widger

Publishing a GitHub Release publishes `@immediately-run/widger` to npm. The `publish` job in
[`ci.yml`](../.github/workflows/ci.yml) runs after the tests. It uses npm's
[trusted publishing](https://docs.npmjs.com/trusted-publishers), so no npm token is stored.

## Once, by the owner

1. **Publish the first version by hand.** npm accepts a trusted publisher only for a package that exists. In a clean
   checkout of `main`, signed in to npm: `npm ci`, then `npm publish --tag next`.
2. **On npmjs.com,** open the package → *Settings* → *Trusted publishing* → *GitHub Actions*, and enter the
   organization `immediately-run`, the repository `widger`, the workflow `ci.yml` and the environment `npm`.
3. **On GitHub,** *Settings* → *Environments* → *New environment* `npm`. Limit it to tags that match `v*`. Add yourself
   as a reviewer if every release should wait for your click.
4. **After the first release from the workflow,** choose *Require two-factor authentication and disallow tokens* in the
   package's npm settings.

## Each release

1. In a pull request: `npm version <version> --no-git-tag-version`. Merge it.
2. On GitHub, *Releases* → *Draft a new release*. Make the tag `v<version>` on `main`, write the notes and publish.

A version such as `1.0.0-rc.2` goes to npm's `next` tag, and others to `latest`. If the Git tag isn't the version in
`package.json`, the job stops before it publishes.
