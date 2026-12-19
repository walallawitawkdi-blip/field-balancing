# Field balancing

A phone web app for single-plane field balancing of fans and blowers, built around the way we balance with the Acoem / OnePROD Falcon: free run, trial run, correction and trim runs, with vertical (V) and horizontal (H) readings.

**Open it:** https://walallawitawkdi-blip.github.io/field-balancing/

On Android, open the link in Chrome and choose **Add to Home screen**. After the first visit it also works offline.

## Pages

- **Rotor lab** – the free run. Rotor drawing with tacho, V and H positions, the readings as markers, and the estimated heavy spot from each sensor. Checks: V and H agreement, amplitude ratio, ISO 10816-3 / 20816-3 zone, speed. Suggests a trial weight (10% of rotor weight as force, 5% above 3600 rpm) and the safer side to put it.
- **Trial** – Trial 1, Trial 2, … Swipe right for the weights on the rotor during that run, left for the simulation. 30/30 rule check and a next-trial suggestion when the effect is too small.
- **Correction** – Correction, Trim 1, Trim 2, … Same layout. Tells you what to add next (or what to replace everything with), and the balance quality grade reached.
- **Reading from photos** – on any run, tap **Take photo** (or **Choose photos** to pick several) with the analyzer on the measurement screen. The app finds the screen, turns it upright, reads Amplitude, Phase and Speed, tells V from H by the point name (…HVCC / …VVCC) and fills the reading. Values it is unsure of get an orange box; **Undo** puts everything back. Tap the camera icon on V or H to see the photo next to the values. It warns when the photo is from a different run.
- **Job, Practice, Rules** – coming in the next stages (PDF report, practice rotor, rules).

Top of every page: **Rotor / Side** (rotor drawing with unbalance arrows, or the two analyzer-style polar plots) and **Measured / Sensor offset** (phase as measured, or with the sensor angle removed so V and H can be compared).

## How the calculation works

Every run is stored as *the list of weights on the rotor during that run* plus its V and H readings (amplitude and phase, 1X). The app fits one straight-line model per sensor to all runs together by weighted least squares:

reading = free-run vibration + influence × (sum of weights on the rotor)

So it does not matter if a trial weight was left on, removed, or moved: each run says exactly what was on the rotor. The correction is the weight that minimises V and H together (least squares across sensors). Runs can be excluded from the fit, repeated readings are averaged, low readings (< 1 mm/s) and noisy readings count less, and the app flags speed changes over 1% and runs the model does not fit.

The angle convention was checked against real jobs balanced with the Falcon: with only the free run and Trial 1, the app reproduces the analyzer's own suggestion. The example job in the app is practice data made from a known model, not a real job.

References: influence-coefficient and least-squares balancing (Goodman 1964); ISO 21940-11 balance quality grades (Uper = 9549 · G · M / n, g·mm); ISO 21940-13 field balancing procedure; ISO 10816-3 / ISO 20816-3 vibration zones.

## Photo reading

The text reading runs on the phone itself (Tesseract, an open-source OCR engine, in `vendor/tesseract`). Nothing is sent anywhere. The first photo needs internet to download the reader (about 7 MB); after that it works offline. It reads the Falcon / OnePROD measurement screen; other screens (definition, computation, setup) are refused. Each photo is kept on the phone as an upright picture of the screen, linked to its reading.

## Your data

Jobs are saved only on the phone that made them (browser storage). Use the folder button → **Export job file** to back up a job or send it to a colleague, and **Import job file** to open one. Photos stay on the phone and are not in the job file. Nothing is uploaded anywhere.

## Updating the app

The site is served by GitHub Pages from the `main` branch. Change the files, push, and phones pick up the new version the next time they open the app online.
