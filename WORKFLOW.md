# Cut the steps, keep the bug

[Launch Replay](https://icecubesaad.github.io/replay-checkout/) and choose **Try a pricing bug** in a fresh browser.

Wait for the first mismatch. Choose Trim to failure. The reducer tests shorter sequences, drops unrelated cart actions, then runs both checkouts again.

Six clicks become four. The exact overcharge survives. The old build shows $29.48, the fixed build $28.80. Undo the trim or export the shortened test.

![Cut the steps, keep the bug](workflow.png)

[Phone screenshot](workflow-mobile.png)

## Scope

This is a bounded search on two sample storefronts. It preserves the failing action and both prices. It cannot guarantee the shortest possible path.

## Reproduce this check

Use Python 3.11 or later with Playwright. The test opens an ephemeral loopback server, checks the workflow at 1440 and 390 pixels and reports any failures.

```sh
python -m pip install playwright
python -m playwright install chromium
python verify_workflow.py
```

To test the published version, add `--live`. The original narrated walkthrough covers the base workflow.
