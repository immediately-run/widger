# Release Widger

Publishing a GitHub Release publishes `@immediately-run/widger` to npm. The `publish` job in
[`ci.yml`](../.github/workflows/ci.yml) runs after the tests. It uses npm's
[trusted publishing](https://docs.npmjs.com/trusted-publishers), so no npm token is stored.

## Once, by the owner

1. **Make the package on npm.** npm accepts a trusted publisher only for a package that exists. Done on 2026-12-29,
   with the placeholder version `0.0.0-stage`.
2. **On npmjs.com,** open the package → *Settings* → *Trusted publishing* → *GitHub Actions*, and enter the
   organization `immediately-run`, the repository `widger`, the workflow `ci.yml` and the environment `npm`.
3. **On GitHub,** *Settings* → *Environments* → *New environment* `npm`. Limit it to tags that match `v*`. Add yourself
   as a reviewer if every release should wait for your click.
4. **After the first release from the workflow,** choose *Require two-factor authentication and disallow tokens* in the
   package's npm settings.

## Each release

1. Run `node test/live/check-app.ts build`. It tries this checkout's build in an app on immediately.run, which needs a
   browser, the network and `immediately.run` (`@immediately-run/cli`) on the `PATH`.
2. In a pull request: `npm version <version> --no-git-tag-version`. Merge it.
3. On GitHub, *Releases* → *Draft a new release*. Make the tag `v<version>` on `main`, write the notes and publish.
4. If the version in `SPEC.md` is new, also tag its text: `git tag spec-v<version> v<version>`, then
   `git push origin spec-v<version>`. `SPEC_HISTORY.md` lists these versions.

A version such as `1.0.0-rc.2` goes to npm's `next` tag, and others to `latest`. If the Git tag isn't the version in
`package.json`, the job stops before it publishes.

Don't publish a version by hand as well: npm accepts each version once, so the job would then fail.
