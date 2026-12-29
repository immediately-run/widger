# Check in the browser

An immediately.run app that uses Widger as a library: it reads the files of its own repository, runs
`check` on them and lists the findings. No server is involved.

`npm run test:live` in the root of this repository copies the app to a temporary Git repository with
some pages, pins Widger to a commit, opens it on immediately.run and compares the findings with those
of `widger check --json`.
