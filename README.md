# The Healing Modalities Mandala

A teaching map of twenty healing modalities from prenatal and perinatal psychology: what each one is, who it serves, when in life it may fit, what a person can explore on their own, and when to refer to a trained practitioner.

Created by Erin Singleton, a student in APPPAH's Prenatal & Perinatal Educator certification. An educational map, not medical advice.

## The wheel

- **The center:** prenatal and perinatal healing, the heart of the mandala. Tapping it shows what the mandala centers on.
- **The petals:** the twenty modalities, one to a petal, grouped and colored by type, with the name written along the long edge. Tap a petal to open its card.
- **Outer petals:** past the type band, each wedge ends in a small bloom. The largest petal, at the back and as wide as the wedge, is the modality's main type; when it draws on other types, smaller petals are layered in front of it, each smaller than the last, in order of how much (up to three in all). The choices, their order, and the evidence for each are in `data/alsotypes.csv`, most significant first (a "Support" column marks the thinner ones). Hovering over an outer petal shows what the type means and why it fits that modality, from `data/typewhy.csv` (drafted by Claude for review). Tapping a type lists its own modalities and then the ones that also draw on it, and the type filter includes both.
- **When it may fit:** six thin rings around the petals, one for each stage of life, from the inside out: preconception, pregnancy, birth, fourth trimester, early childhood, and adulthood. Each stage has its own shade, in a soft rainbow, from rose at preconception to lavender at adulthood, the same in light and dark mode, set as `--when-0` to `--when-5` in `index.html`. Each filled mark carries its stage name; empty marks stay blank.
- **Type:** the outer band names the seven types. Tapping one shows only its modalities.
- **The braid** (set aside for now): three strands, the self, the educator, and the practitioner. Set `SHOW_BRAID` to `true` in `index.html` to bring it back.

Each card follows the path an educator walks with a family, ending in three steps: explore it yourself, go deeper with a practitioner, and reach out if.

The "How to read" tab explains the wheel in three rows: inner petals, rings, and outer petals and band. Tapping a row's name lights up that part of the wheel and fades the rest; tapping it again brings the whole wheel back. The Rings row and the Outer petals and band row each end with a key, and a fourth row, Who it is for, has a key of its own. Tapping a stage or a type in a key filters the wheel to the modalities that match, and a Clear button brings them all back.

## The data

The spreadsheet is the source of truth. Its text is never retyped in the code.

1. Export the Modalities tab as `.csv` and save it as `data/modalities.csv` (an `.xlsx` works too).
2. Run `python3 build.py`, or `python3 build.py "data/your file.csv"` for another file name.
3. That writes `modalities.json` and `modalities.js`. The page loads `modalities.js`.

The build checks that every type is one it knows and reports anything it could not place.

**Who it is for.** Each card shows small chips for its groups, then the spreadsheet's own words. `build.py` sorts the words into six groups that follow the Module 12 objective: Families, Mothers, Fathers and partners, Babies (prenate, newborn, baby, infant), Children, and Non-parent adults. The words for each group are listed in `WHO` near the top of `build.py`. "Fathers and partners" appears where the sheet names a father, partner, or couple, and on every modality listed in `data/fathers.csv`: those where they can heal their own birth story, take part with the family, or both. That file also holds the short line each card shows about fathers and partners. Non-parent adults is its own bracket, for adults who are not parents, or not yet, healing their own early story. One rule keeps the adult groups in step: a modality with an Adulthood ring is also in Adults; anything in Adults is also in Fathers and partners; and anything in Fathers and partners is also in Mothers. So Non-parent adults (15) sits inside Fathers and partners (18), which sits inside Mothers (20). The How to read tab has a fourth row, Who it is for, whose key filters the wheel by group.

**The rule for types.** The main type is the method: how the healing happens. An "Also draws on" type must be a core part of the method, not an incidental step. Every reason in `data/typewhy.csv` names its Module 12 source in the "Source" column; the one reason not found in the Module 12 folder (EFT, Energetic) says so. The seventh type, "Memory reprocessing," was called "Cognitive" until the type review; EMDR's type is set through `data/edits.csv`.

**References.** A "References" drop-down at the end of the About section lists the Module 12 articles the cards draw on, from `data/references.csv` (APA citation with *asterisks* for italics, an optional link, and the modalities that cite it, separated by "|"). The list is numbered in file order, and each modality name opens its card. Each card that cites an article ends with a "Sources" section using the same numbers; tapping a number opens the drop-down at that article. Videos, slides, and books are left out for now.

**Type descriptions.** Hovering over a type on the outer band shows what that type means. The descriptions live in `data/types.csv` (columns "Type" and "Description"). A tab named "Types" with the same columns in the spreadsheet takes their place if you add one. Rebuild after editing either.

**Reach out if.** Each card's third step shows the sheet's "Reach out if" text. One general line appears once, in the About section: "Thoughts of self-harm, severe depression, or a medical emergency: call or text 988, or call 911." That line is set as `CRISIS` in `modality-card.js`.

**Session text.** `data/sessions.csv` holds longer "What a session looks like" text for ten modalities, drawn from the Module 12 readings named in its "Drawn from" column. Claude drafted it for Erin's review. A row there replaces the spreadsheet's text for that modality; delete a row to go back to the sheet, and rebuild. `data/selfhelp.csv` does the same for "Explore it yourself" (Heartfulness womb cleaning and Bonding Repair Therapy so far), also drafted by Claude for review. `data/glossary.csv` holds the tap-to-define words (term, other forms, definition, and where it came from); each card underlines the first use of each word. The definitions were drafted by Claude for review. `data/overview.csv` holds the opening paragraph at the top of each card, also drafted by Claude for review. It replaces the one-line definition and the "in plain words" box on the card; the one-line definition still shows when hovering over a petal. `data/stages.csv` adds "When it may fit" stages after the sheet, such as preconception for modalities a person can use for their own healing before conceiving. The notes were drafted by Claude for review. `data/edits.csv` changes a single cell of the sheet (modality, column, new text, and why).

**Course wording.** The page is public, so `build.py` shows "(module presenters)" as "(course presenters)" and leaves out the sheet's link notes, such as "(from module notes)" and "Not verified" (see `PUBLIC`). The sheet's source column is not used; the cards list only the articles in `data/references.csv`.

## Files

- `index.html`: the page and the wheel.
- `modality-card.js`: the card for one modality, with its own styles. It is kept apart so other mandalas can load it with `modalities.js` and show the same cards.
- `build.py`: spreadsheet to data. Uses only the Python standard library.
- `favicon.svg`

Settings saved in the browser use the `hm-` prefix (`hm-theme`).

**What brings you here.** A third tab next to How to read and All twenty. It lists concerns a person may come with, from `data/concerns.csv` (Group, the heading it sits under; Concern; Modalities separated by "|"; and Drawn from, which quotes the card line each link comes from). The concerns sit in four groups, shown as two columns: Before birth, Birth and after, My baby or child, and Feelings and my own story. Each concern links only to modalities whose own card names it. Tapping a concern lights up those modalities on the wheel and lists them with their "What it addresses" words; the stage and Who it is for keys there narrow it further. A readable copy of the bank, with every quote, is "Concerns bank draft.md" in the Module 12 folder.

**Time in life on What brings you here.** Under "Narrow it down" there are two rows, Who it is for and Time in life. There, Time in life is the time the healing focuses on: now, a time before, or a time ahead. A stage matches if the modality has that ring, or if `data/healtimes.csv` says it helps heal that time (Modality, stages separated by "|", Drawn from, Note). So Adults with Early childhood shows modalities an adult can use to heal their early years, and Babies with Birth shows those for a baby's birth. Times that do not fit the person chosen are grayed out: Babies can choose Pregnancy, Birth, or Fourth trimester; Children those and Early childhood (see `WHO_TIMES` in index.html), and tapping a time grays out the people it does not fit. For Non-parent adults alone, Pregnancy, Birth, Fourth trimester, and Early childhood count only the times a card says it heals, since those rings describe a mother or child. The stage key in How to read still follows the rings only. A readable copy with every quote is "Time to heal draft.md" in the Module 12 folder.
