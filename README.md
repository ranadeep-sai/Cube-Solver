# CubePilot — 3×3 Rubik's Cube Solver

## Requirements
- Python 3.10+
- Internet connection for the Three.js CDN and Google Fonts (the solver backend runs locally).

## Run on Windows
1. Extract the ZIP.
2. Open a terminal in the `rubiks-cube-solver` folder.
3. Create a virtual environment:
   `py -m venv .venv`
4. Activate it:
   `.venv\Scripts\activate`
5. Install dependencies:
   `pip install -r requirements.txt`
6. Start the server:
   `python app.py`
7. Open `http://127.0.0.1:5000` in Chrome.

## Run on macOS / Linux
1. Open Terminal in the project folder.
2. Create and activate a virtual environment:
   `python3 -m venv .venv`
   `source .venv/bin/activate`
3. Install and run:
   `pip install -r requirements.txt`
   `python app.py`
4. Open `http://127.0.0.1:5000`.

## Phone camera
For camera access, browsers require HTTPS or localhost. For local testing on the same phone, run the server on the phone or use an HTTPS deployment. On a computer, open localhost and grant camera permission.

## Photographing the faces
- Upload one face per card: U, R, F, D, L, B.
- Hold the camera perpendicular to the face.
- Make the 3×3 face fill most of the frame.
- Keep all nine sticker centres visible.
- Avoid glare and strong shadows.
- Use the same face orientation consistently. The centre sticker must remain in the centre.
- Verify/correct detected colours before solving.

## Important limitation
The current colour detector samples a regular 3×3 grid in each photo. It works best when the cube face is square-on and centred. It is not a general-purpose perspective detector; tilted, partially hidden, or irregularly framed photos may need retaking. The verification screen is included for corrections.

The 3D viewer provides a move-sequence visualization. It starts from a solved-colour model rather than reconstructing the exact photographed scramble; the solver's text sequence is the authoritative solution. A production version should reconstruct the scanned cubelet state and animate each turn from that state.
