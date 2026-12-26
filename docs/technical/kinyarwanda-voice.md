# Kinyarwanda speech: can the app listen and talk?

Read on 26 December 2026 from the models' own pages. **Nothing here is in the app.** We have not run these models ourselves.

## Turning speech into text

| Model | Licence on its page | Errors reported | Files |
|---|---|---|---|
| [Whisper Small Kinyarwanda](https://huggingface.co/mbazaNLP/Whisper-Small-Kinyarwanda) (Mbaza NLP) | CC BY 4.0, asks you to accept terms first | About 24 words wrong in 100 | 3.9 GB for the whole project |
| [Mbaza ASR Afrivoice 660h](https://huggingface.co/DigitalUmuganda/Mbaza-ASR-Afrivoice-660h) (Digital Umuganda) | CC BY 4.0, asks you to accept terms first | No figure we could read. One [outside test](https://github.com/chabelbossa/digital-umuganda-edge-voice-ai) of only 20 clips found about 23 in 100 | 0.5 GB |
| [Coqui STT](https://huggingface.co/mbazaNLP/kinyarwanda-coqui-stt-model) (Mbaza NLP, 2022) | Page says both Apache 2.0 and Mozilla 2.0 | 39 in 100 | 0.1 GB |

These figures come from different recordings, so they cannot be compared exactly.

## Turning text into speech

| Model | Licence on its page | Quality reported |
|---|---|---|
| [Kinyarwanda TTS](https://huggingface.co/mbazaNLP/kinyarwanda-tts-model) (Mbaza NLP, 2022) | Mozilla 2.0 | 3 of 5 from listeners. Its page says tones are sometimes wrong |
| [XTTS health voices](https://huggingface.co/DigitalUmuganda/xtts_based_male_female_health_model) (Digital Umuganda, 2026) | MIT. It is built on XTTS, so ask whether XTTS's own terms allow business use | None on the page we read. Made for health |
| [MMS Kinyarwanda](https://huggingface.co/facebook/mms-tts-kin) (Meta) | CC BY-NC 4.0: **not for business use** | None |

## What it would cost

The free Render server has 512 MB of memory and sleeps. None of the better models fits there with the API. It would need its own paid server that is always on, or a phone that can hold 0.5 GB or more, which low-cost phones cannot spare. Get a price for a server with at least 4 GB before deciding.

## Recommendation

Wait. About one word in four is wrong, and in a request the wrong word can be the price, the place or the danger. A voice note that a person listens to is right every time, costs nothing more, and is already in the app.

If you want it later, do it in this order:

1. Ask Digital Umuganda about business use, and about errors on real phone recordings.
2. Collect 100 short recordings about repairs, from people who agree to it in writing.
3. Measure the errors on those. Go on only below 10 in 100, and always show the text for the person to correct before it is sent.
4. Keep the recording beside the text, so the worker can always hear the original.
