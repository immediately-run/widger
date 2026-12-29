# Check in the browser

An immediately.run app that uses Widger as a library: it reads the files of its own repository, runs
`check` on them and lists the findings. No server is involved.

An app of your own names a release of `@immediately-run/widger` in its `dependencies`. A `github:` dependency
doesn't work, because the repository holds no build.

`npm run test:live` in the root of this repository copies the app to a temporary Git repository with
some pages and a build of the pinned commit, opens it on immediately.run and compares the findings with those
of `widger check --json`.
