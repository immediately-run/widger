# Check and move pages in the browser

An immediately.run app that uses Widger as a library. It reads the files of its own repository, copies them to a
folder in memory, lists what `check` finds, and moves a page there with every link corrected. No server is involved.

It installs Widger from npm, like any other dependency. A `github:` dependency doesn't work, because the repository
holds no build.

`npm run test:live` in the root of this repository copies the app to a temporary Git repository with some pages, opens
it on immediately.run, and compares its findings and the files after a move with those of the `widger` command.
