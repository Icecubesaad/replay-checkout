# Replay

Record the first checkout action that breaks a discount, then export a regression test.

[Open the demo](https://icecubesaad.github.io/replay-checkout/) · [Watch the walkthrough](https://icecubesaad.github.io/replay-checkout/demo.mp4) · [Transcript](demo.srt)

Start recording. Add a journal and a pen. Apply SAVE10, increase the pen quantity, then stop. The recorded build charges $29.48. The corrected build charges $28.80. Remove the last step, then undo to see how a single interaction changes the outcome.

### Run and test

Use Node 22+, Python 3 and Playwright. The local fixture is self-contained. No API keys, customer data or external storefronts are required.

```sh
npm install
npm run build
npx playwright install chromium
npm test
```

The Playwright config launches a loopback Python server. The tests cover import validation, editing, reload, mobile and both pricing engines. To test an exported recording, copy exports/cutline-recording.spec.js into tests and run npm test again. Cutline is the older recording schema and export filename.

### AWS Amplify Gen 3

The build uses the AWS Amplify skill installed from the [AWS Agent Toolkit](https://github.com/aws/agent-toolkit-for-aws). The build script writes the tested app and its companion fixture to public and rejects unexpected output files. The amplify.jsonc file requests only static hosting. Verify the Basic plan and your own account before deploying. The GitHub Pages preview is separate from Amplify. No backend, database or paid integration is necessary.

![Demo](preview.png)
