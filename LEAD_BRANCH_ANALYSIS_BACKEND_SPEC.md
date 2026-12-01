# Backend Requirements: Lead Branch Analysis & Export

**Document Type:** Feature Requirement & API Contract  
**Module:** Lead CMS  
**Date:** 2026-11-28  

---

## 1. Requirement Summary & Use Case

We are building a **Lead Branch Analysis** page in the CMS.

### The Problem & Use Case:
Suppose today we receive **10 leads**. 
When I apply a filter in the CMS (for example: Date = "Today" or campaign = "Admission 2026"), the filter returns **8 leads** distributed across **4 branches** (e.g., Salt Lake: 3, Park Street: 2, Howrah: 2, New Town: 1).

I need a dedicated analysis page that:
1. **Requires a Filter to Work**: The analysis must **only run when filtering criteria are applied** (date range, campaign, search term, branch, etc.). Without any filter selected, it must not execute or return all database records.
2. **Displays KPI Summary**: Total filtered leads, total branches, valid/invalid OTP count, duplicate count, and top traffic source.
3. **Displays Branch-Wise Breakdown**: For each branch in the filtered data, show its lead count, percentage of total leads, OTP ratio, top UTM sources, and the list of lead records under that branch.
4. **Supports Two Types of Export**:
   - **Export All**: Download all 8 leads across all branches in one file.
   - **Export Specific Branch**: A button to download only a specific branch (e.g., download only Salt Lake's 3 leads).

---

## 2. What I Need From the Backend

We need two endpoints:
1. **Analysis Data Endpoint**: Returns the summary KPIs, branch counts, and leads grouped by branch.
2. **Export Endpoint**: Generates CSV/Excel download for all filtered leads or for one selected branch.

---

## 3. Endpoint 1: Lead Branch Analysis

### `GET /api/v1/backend/leads/analysis`

### 3.1. Filter Parameters I Will Send (Query Params)

I will send the exact same filter parameters we currently use on the Lead List page:

| Parameter | Type | Required? | Example | Description |
| :--- | :---: | :---: | :--- | :--- |
| `module` | `string` | **Yes** | `wbnarayanaschools` | School module key |
| `date_from` | `string` | Optional | `2026-11-28` | Start date |
| `date_to` | `string` | Optional | `2026-11-28` | End date |
| `search` | `string` | Optional | `Rohan` | Search by name, phone, or email |
| `exclude_search`| `string` | Optional | `test` | Exclude test/demo leads |
| `branch` | `string` | Optional | `Salt Lake` | Filter by specific branch |
| `city` | `string` | Optional | `Kolkata` | Filter by city |
| `class` | `string` | Optional | `Class XI` | Filter by class |
| `board` | `string` | Optional | `CBSE` | Filter by board |
| `otp_validation`| `string`| Optional | `VALID` | `VALID` or `INVALID` |
| `utm_source` | `string` | Optional | `google` | Traffic source |
| `utm_medium` | `string` | Optional | `cpc` | Medium |
| `utm_campaign` | `string` | Optional | `admissions_2026` | Campaign |
| `phone_mode` | `string` | Optional | `all` | `all`, `unique`, or `duplicates_only` |
| `name_mode` | `string` | Optional | `all` | `all`, `unique`, or `duplicates_only` |

### 3.2. Mandatory Validation Rule
- **At least one filter criterion must be present** along with `module`.
- If a request is received with **only `module` and no filters**, return **HTTP 422** with message:
  `"Please select at least one filter (date range, branch, search, etc.) to generate analysis."`

---

### 3.3. Exact Response Format I Need

```json
{
  "success": true,
  "message": "Lead analysis generated successfully.",
  "data": {
    "summary": {
      "total_leads": 8,
      "total_branches": 4,
      "valid_otp_count": 7,
      "invalid_otp_count": 1,
      "otp_validation_rate": 87.5,
      "duplicate_phone_count": 1,
      "duplicate_name_count": 0,
      "top_utm_source": "google",
      "top_utm_source_count": 5
    },
    "branches": [
      {
        "branch_name": "Salt Lake",
        "total_leads": 3,
        "percentage_of_total": 37.5,
        "valid_otp_count": 3,
        "invalid_otp_count": 0,
        "duplicate_count": 1,
        "top_sources": [
          { "source": "google", "count": 2 },
          { "source": "meta", "count": 1 }
        ],
        "leads": [
          {
            "id": 1024,
            "entrydate": "2026-11-28 09:15:00",
            "name": "Rohan Gupta",
            "phone": "9876543210",
            "parent_email": "rohan.gupta@example.com",
            "city": "Kolkata",
            "branch": "Salt Lake",
            "class": "Class XI",
            "board": "CBSE",
            "otp_validation": "VALID",
            "utm_source": "google",
            "utm_medium": "cpc",
            "utm_campaign": "admissions_2026",
            "is_phone_duplicate": true,
            "phone_duplicate_count": 2,
            "is_name_duplicate": false,
            "name_duplicate_count": 1,
            "branch_count": 3,
            "class_count": 2
          },
          {
            "id": 1025,
            "entrydate": "2026-11-28 10:30:12",
            "name": "Aanya Sengupta",
            "phone": "9830123456",
            "parent_email": "aanya.s@example.com",
            "city": "Kolkata",
            "branch": "Salt Lake",
            "class": "Class IX",
            "board": "ICSE",
            "otp_validation": "VALID",
            "utm_source": "meta",
            "utm_medium": "ad",
            "utm_campaign": "school_fair",
            "is_phone_duplicate": false,
            "phone_duplicate_count": 1,
            "is_name_duplicate": false,
            "name_duplicate_count": 1,
            "branch_count": 3,
            "class_count": 1
          },
          {
            "id": 1028,
            "entrydate": "2026-11-28 11:45:00",
            "name": "Priyanka Roy",
            "phone": "9831998877",
            "parent_email": "priyanka.roy@example.com",
            "city": "Kolkata",
            "branch": "Salt Lake",
            "class": "Class XI",
            "board": "CBSE",
            "otp_validation": "VALID",
            "utm_source": "google",
            "utm_medium": "cpc",
            "utm_campaign": "admissions_2026",
            "is_phone_duplicate": false,
            "phone_duplicate_count": 1,
            "is_name_duplicate": false,
            "name_duplicate_count": 1,
            "branch_count": 3,
            "class_count": 2
          }
        ]
      },
      {
        "branch_name": "Park Street",
        "total_leads": 2,
        "percentage_of_total": 25.0,
        "valid_otp_count": 2,
        "invalid_otp_count": 0,
        "duplicate_count": 0,
        "top_sources": [
          { "source": "google", "count": 2 }
        ],
        "leads": [
          {
            "id": 1030,
            "entrydate": "2026-11-28 12:10:00",
            "name": "Vikram Seth",
            "phone": "9820556677",
            "parent_email": "vikram.seth@example.com",
            "city": "Kolkata",
            "branch": "Park Street",
            "class": "Class VIII",
            "board": "CBSE",
            "otp_validation": "VALID",
            "utm_source": "google",
            "utm_medium": "cpc",
            "utm_campaign": "admissions_2026",
            "is_phone_duplicate": false,
            "phone_duplicate_count": 1,
            "branch_count": 2,
            "class_count": 1
          },
          {
            "id": 1033,
            "entrydate": "2026-11-28 13:00:15",
            "name": "Sneha Mukherjee",
            "phone": "9830001122",
            "parent_email": "sneha.m@example.com",
            "city": "Kolkata",
            "branch": "Park Street",
            "class": "Class X",
            "board": "ICSE",
            "otp_validation": "VALID",
            "utm_source": "google",
            "utm_medium": "search",
            "utm_campaign": "brand_campaign",
            "is_phone_duplicate": false,
            "phone_duplicate_count": 1,
            "branch_count": 2,
            "class_count": 1
          }
        ]
      },
      {
        "branch_name": "Howrah",
        "total_leads": 2,
        "percentage_of_total": 25.0,
        "valid_otp_count": 1,
        "invalid_otp_count": 1,
        "duplicate_count": 0,
        "top_sources": [
          { "source": "meta", "count": 1 },
          { "source": "direct", "count": 1 }
        ],
        "leads": [ /* ... leads for Howrah ... */ ]
      },
      {
        "branch_name": "New Town",
        "total_leads": 1,
        "percentage_of_total": 12.5,
        "valid_otp_count": 1,
        "invalid_otp_count": 0,
        "duplicate_count": 0,
        "top_sources": [
          { "source": "google", "count": 1 }
        ],
        "leads": [ /* ... leads for New Town ... */ ]
      }
    ]
  }
}
```

---

## 4. Endpoint 2: Lead Branch Analysis Export

### `GET /api/v1/backend/leads/analysis/export`

### 4.1. Parameters I Will Send
I will pass the same active filter parameters as above, plus:

| Parameter | Type | Required? | Example | Description |
| :--- | :---: | :---: | :--- | :--- |
| `export_branch` | `string` | Optional | `Salt Lake` | If set to a branch name, export **only that branch's leads**. If omitted or `all`, export **all branches**. |
| `format` | `string` | Optional | `csv` | `csv` (default) or `xlsx` |

### 4.2. File Output Needed
- **File Type**: CSV (`text/csv; charset=utf-8`)
- **File Name**:
  - For single branch: `leads-analysis-Salt-Lake-2026-11-28.csv`
  - For all branches: `leads-analysis-all-branches-2026-11-28.csv`
- **Columns Required in CSV**:
  1. `Lead ID`
  2. `Entry Date`
  3. `Branch`
  4. `City`
  5. `Student/Parent Name`
  6. `Phone Number`
  7. `Parent Email`
  8. `Class`
  9. `Board`
  10. `OTP Status`
  11. `Traffic Source`
  12. `Medium`
  13. `Campaign`
  14. `Phone Duplicates`
