# Release notes ("What's new" on Google Play)

Play shows up to 500 characters per language for each release. When uploading a build
(Play Console → Test and release → the track → Create new release), paste the whole block below into
**Release notes**. Play splits it by the language tags. Tags that don't match a listing language are ignored.

For every update: add a new section at the top with the version and build, keep each language under
500 characters, bump `BUILD` in `js/data.js` (only when adding a What's new entry) and `versionCode` in `android/version.properties` (every upload), and add a matching
entry to the in-game "What's new" list (`WHATS_NEW` in `js/data.js`).

Each language's notes come from its listing in `store/listings/<code>.md`.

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
<es-419>
Te damos la bienvenida a Eggstillion. Sin pensar. Solo huevos.
• Toca la casa de campo para incubar pollos y mira cómo caminan a sus corrales
• Recoge huevos, construye seis corrales y mejóralos
• 100 granjas para comprar, cada una con un nuevo look para tu gallo
• Talentos que te acompañan en cada granja
• Día y noche, huevos dorados y retos diarios
• Anuncios solo cuando eliges ver uno
¿Dudas? Ajustes > Ayuda y preguntas.
</es-419>
<pt-BR>
Boas-vindas ao Eggstillion. Sem pensar. Só ovos.
• Toque na casa da fazenda para chocar galinhas e veja todas caminharem até os galinheiros
• Colete ovos, construa seis galinheiros e melhore todos eles
• 100 fazendas para comprar, cada uma com um visual novo para o seu galo
• Habilidades que ficam com você em todas as fazendas
• Dia e noite, ovos dourados e desafios diários
• Anúncios só quando você escolhe ver um
Dúvidas? Ajustes > Ajuda e perguntas.
</pt-BR>
<de-DE>
Willkommen bei Eggstillion. Kein Denken. Nur Eier.
• Tipp aufs Bauernhaus, um Hühner auszubrüten, und sieh zu, wie sie zu ihren Ställen laufen
• Sammle Eier, baue sechs Ställe und rüste sie auf
• 100 Höfe zum Kaufen, jeder mit einem neuen Look für deinen Hahn
• Skills, die dir auf jedem Hof erhalten bleiben
• Tag und Nacht, goldene Eier und Tagesaufgaben
• Werbung nur, wenn du dich dafür entscheidest
Fragen? Einstellungen > Hilfe & Fragen.
</de-DE>
<id>
Selamat datang di Eggstillion. Tanpa pikir. Cukup telur.
• Ketuk rumah ladang untuk menetaskan ayam dan lihat mereka berjalan ke kandang
• Kumpulkan telur, bangun enam kandang, lalu upgrade
• 100 ladang untuk dibeli, masing-masing dengan tampilan baru untuk jagomu
• Skill yang tetap ada di setiap ladang
• Siang dan malam, telur emas, dan tantangan harian
• Iklan hanya saat kamu memilih menontonnya
Ada pertanyaan? Pengaturan > Bantuan & pertanyaan.
</id>
<ru-RU>
Добро пожаловать в Eggstillion. Никаких мыслей. Только яйца.
• Тапай по дому фермера, чтобы выводить кур, и смотри, как они идут в курятники
• Собирай яйца, строй шесть курятников и улучшай их
• 100 ферм на покупку, у каждой новый облик для твоего петуха
• Навыки, которые остаются с тобой на каждой ферме
• День и ночь, золотые яйца и ежедневные задания
• Реклама только если ты сам решил её посмотреть
Вопросы? Настройки > Помощь и вопросы.
</ru-RU>
<hi-IN>
Eggstillion में आपका स्वागत है। कोई फ़िक्र नहीं। बस अंडे ही अंडे।
• मुर्गियाँ हैच करने के लिए फ़ार्महाउस को टैप करें और उन्हें दड़बों तक जाते देखें
• अंडे जमा करें, छह दड़बे बनाएँ और उन्हें अपग्रेड करें
• ख़रीदने के लिए 100 फ़ार्म, हर एक में आपके मुर्गे के लिए नया लुक
• हुनर जो हर फ़ार्म पर आपके साथ रहते हैं
• दिन और रात, सुनहरे अंडे और रोज़ की चुनौतियाँ
• विज्ञापन सिर्फ़ तब, जब आप देखना चुनें
सवाल हैं? सेटिंग > मदद और सवाल।
</hi-IN>
<ja-JP>
Eggstillion へようこそ。なにも考えない。たまごだけ。
• 農家をタップしてニワトリをふ化させ、小屋へ歩く姿を見守ろう
• たまごをあつめて、6つの小屋を建ててアップグレード
• 買える農場は100か所。おんどりの新しい見た目も登場
• スキルはどの農場でも引き継がれます
• 昼と夜、黄金のたまご、デイリーチャレンジ
• 広告は自分で見ると決めたときだけ
ご質問は 設定 > ヘルプとよくある質問 へ。
</ja-JP>
<ko-KR>
Eggstillion에 오신 걸 환영해요. 생각은 넣어 두세요. 알만 있으면 돼요.
• 농가를 눌러 닭을 부화하고 닭장으로 걸어가는 모습 보기
• 알을 모으고 닭장 여섯 개를 지어 업그레이드하기
• 살 수 있는 농장 100개, 수탉의 새 모습까지
• 스킬은 어느 농장에서나 그대로
• 낮과 밤, 황금 알, 일일 도전
• 광고는 직접 보기를 고를 때만
궁금한 점은 설정 > 도움말 및 질문에서 확인하세요.
</ko-KR>
<zh-CN>
欢迎来到 Eggstillion。什么都不想，只有蛋。
• 点农舍孵化小鸡，看它们走向鸡舍
• 收集鸡蛋，建造六个鸡舍并升级
• 100 个农场可买，公鸡有新造型
• 技能在每个农场都会保留
• 昼夜变化、金蛋和每日挑战
• 只有你选择观看时才有广告
有疑问？设置 > 帮助与常见问题。
</zh-CN>
```
