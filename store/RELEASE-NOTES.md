# Release notes ("What's new" on Google Play)

Play shows up to 500 characters per language for each release. When uploading a build
(Play Console → Test and release → the track → Create new release), paste the whole block below into
**Release notes**. Play splits it by the language tags. Tags that don't match a listing language are ignored.

For every update: add a new section at the top with the version and build, keep each language under
500 characters, bump `BUILD` in `js/data.js` and `versionCode` in `android/app/build.gradle`, and add a matching
entry to the in-game "What's new" list (`WHATS_NEW` in `js/data.js`).

The other 9 languages are added with the translated store listings.

## 1.0.0 (build 1): launch

```
<en-AU>
Welcome to Eggstillion. No thoughts. Just eggs.
• Tap the farmhouse to hatch chickens and watch them walk to their coops
• Collect eggs, build six coops and upgrade them
• 100 farms to buy, each with a new look for your rooster
• Skills that stay with you on every farm
• Day and night, golden eggs and daily challenges
• Ads only when you choose to watch one
Questions? Settings > Help & questions.
</en-AU>
<en-US>
Welcome to Eggstillion. No thoughts. Just eggs.
• Tap the farmhouse to hatch chickens and watch them walk to their coops
• Collect eggs, build six coops and upgrade them
• 100 farms to buy, each with a new look for your rooster
• Skills that stay with you on every farm
• Day and night, golden eggs and daily challenges
• Ads only when you choose to watch one
Questions? Settings > Help & questions.
</en-US>
```
