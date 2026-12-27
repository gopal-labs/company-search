# Company search

A search page over 600 made-up companies that finds the right one even when the name isn't typed exactly as registered. Built for the FileSure assignment, for CAs, lawyers and business owners.

**Live page:** https://comp-search-uasl.onrender.com/

## What you can type

| Try typing | What you get |
|---|---|
| `quilon agro` | Quillon Agro, despite the spelling mistake |
| `Everline Foods` | A company found by its old name |
| `bluepeakinfra` | A match despite the missing space |
| `bluepeak infrastucture` | "Infrastructure", even misspelt, is read as "Infra" |
| `U26441RJ1988PLC100137` or `100137` | Search by full or partial company number |
| `Girnar Textiles Kerala` | Name and state |
| `Girnar Textiles Delhi active` | Name, state and status |
| `Girnar Textiles 20/06/2021` | Name and incorporation date |
| `above 2015`, `since 2015`, `between 2010 and 2015` | Incorporation year |
| `above 4 lakh`, `below 2 crore`, `between 2 crore and 4 crore` | Paid-up capital, lowest first |
| `M/s Girnar Textiles` or `CIN: U46570DL2021PTC171377` | Common prefixes are ignored |

## How search handles messy input

- **Spelling:** words under 4 letters must match exactly or as the start of a word. Words of 4 to 7 letters allow one mistake, and longer words two. Swapped letters count as one.
- **Company endings:** "Private Limited", "Pvt Ltd" and "(P)" don't get in the way. Typing only an ending asks for a distinctive word.
- **Ranking:** closer matches come first, rarer words count a little more, and active companies win a tie.
- **States and statuses:** small typos ("kerela") and codes ("KA") work. A state typed in the box overrides the dropdown.
- **Name words come first:** a word is read as a state or status only if the whole text matches no company.
- **Money wording:** "rs", "₹", "lakh", "crore", "more than", "at least" and "or less" are understood.

## What the page shows

- State and company number up front, with a Copy button.
- A warning on struck off, amalgamated and under liquidation companies.
- A note when companies share the exact same name, or differ only by the word "India".
- Matched words highlighted, including in old names.
- State and status filters, 20 results at a time, and the search kept in the page address.
- A CSV download of the full list.

## When nothing matches

The message depends on what was typed. It can suggest close names, explain how long a company number is, point out that a year or amount ruled out a name match, or offer to remove filters. A number that is one or two characters off is shown with a warning to check it.

## What got fixed along the way

- A state typed after a company name wasn't detected. It now filters the results.
- `above 2015` could be read as ₹2,015 of capital. It now means the year.
- Repeated letters such as `aaaa` were shortened to one letter and matched far too much.
- A search of only `pvt ltd` said no company was found. It now explains what to type.

## Run it

```
python3 -m http.server
```

Open `localhost:8000`. Opening `index.html` directly won't load the CSV.

## Tests

```
node test.js
```

The tests cover misspellings, old names, company numbers, company endings, combined filters, years, dates, capital ranges and nonsense input. All 26 searches passed on the final code. They check the search logic only, not the page layout or buttons.

## Files

- `index.html`: the page and its design
- `search.js`: search logic
- `companies.csv`: company list
- `test.js`: search tests

## Decisions

- **Plain HTML and JavaScript:** one small page needs no framework or build step, and hosting is free and simple.
- **No AI model inside the search:** it would need a protected API key and a server, and could be slow or wrong.
- **No search by business purpose:** the data has no column for it, and guessing would be misleading.

## Limits

- Location means state only.
- Typed filters follow set patterns, so unusual phrasing may not be understood.
- Searching happens in the browser, which suits 600 companies but not millions.

## AI use

Built with AI help. The chats are in the `ai-chats` folder.
