# DOI Miner — Scientific Text Extraction & Analysis

A drag-and-drop web tool for cleaning, sorting, and exploring research article metadata exported from DOI-based pipelines.

> Built by **Mark Totonjie** · Stevens Institute of Technology

---

## Live Demo

👉  https://doi-project-data-cleaner-updated.vercel.app/

---

## What It Does

DOI Miner takes a CSV of research article metadata (DOIs, titles, authors, years, abstracts) and gives you an interactive dashboard to:

- **Sort** by any column — title, author, year, abstract — ascending or descending
- **Search** across all fields in real time
- **Inspect** any record by clicking to expand the full abstract and metadata
- **Export** the cleaned, sorted data as a new CSV file

No sign-up, no backend, no API keys needed. Everything runs in the browser.

---

## How It Works

### 1. Collect Data (Python Pipeline)

The original `MTDOIPROJECT.py` script handles data collection:

- Reads a list of DOIs from a text file
- Fetches metadata (title, authors, year, abstract) from **Springer Nature Meta API**
- Falls back to **Elsevier API** when abstracts are missing
- Runs **TF–IDF keyword extraction** and **LDA topic modeling** on the abstracts
- Outputs everything to `articles.csv`

### 2. Clean & Explore (Web Interface)

The React web app picks up where the script leaves off:

- Drag and drop `articles.csv` (or any similarly structured CSV) into the browser
- Instantly view stats: article count, abstract coverage, year range
- Click column headers or filter badges to sort
- Use the search bar to narrow down results
- Click any row to see the full, untruncated record
- Export the current filtered/sorted view as a new CSV

---

## Getting Started

### Use the Web App (Recommended)

Just visit the live demo link above and drop your CSV file in. That's it.

### Run Locally

```bash
git clone https://github.com/mtotonji/DOI-PROJECT-DATA-CLEANER-UPDATED-.git
cd DOI-PROJECT-DATA-CLEANER-UPDATED-
npm install
npm run dev
```

Open `http://localhost:5173` in your browser.

### Run the Python Data Pipeline

```bash
pip install httpx pandas springernature-api-client spacy nltk scikit-learn matplotlib
python -m spacy download en_core_web_sm
python MTDOIPROJECT.py
```

Requires a `dois.txt` file with one DOI per line in the same directory.

---

## Expected CSV Format

The web interface works with any CSV, but is optimized for files with these columns:

| Column     | Description                        |
|------------|------------------------------------|
| `doi`      | Digital Object Identifier          |
| `title`    | Article title                      |
| `authors`  | Author names                       |
| `year`     | Publication year                   |
| `abstract` | Article abstract                   |

---

## Tech Stack

| Layer       | Technology                                              |
|-------------|---------------------------------------------------------|
| Frontend    | React, Vite                                             |
| Data Pipeline | Python, pandas, scikit-learn, spaCy, NLTK             |
| APIs        | Springer Nature Meta API, Elsevier ScienceDirect API    |
| NLP         | TF–IDF, Latent Dirichlet Allocation (LDA)               |
| Deployment  | Vercel                                                  |

---

## Project Structure

```
├── src/
│   ├── DOIMiner.jsx      # Main React web interface
│   ├── App.jsx            # App entry point
│   └── main.jsx           # Vite entry
├── MTDOIPROJECT.py        # Python data collection & analysis pipeline
├── package.json
├── vite.config.js
└── README.md
```

