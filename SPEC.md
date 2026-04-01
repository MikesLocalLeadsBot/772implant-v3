# 772 Implant Website V3 - Complete Specification

## 1. Concept & Vision

**772 Implant V3** is a premium dental implant website that captures the warmth of the Treasure Coast while maintaining clinical authority. The design balances "coastal Florida lifestyle" with "surgical precision" — making patients feel like they're visiting a trusted friend who happens to be a world-class implant specialist. The site should feel like walking into a modern, sun-filled dental office: welcoming, competent, and quietly luxurious.

**Brand Personality:** Confident, caring, local, and refreshingly honest about dental care. We're not just selling implants — we're restoring confidence and quality of life.

---

## 2. Business Information

### Primary Contact
- **Business Name:** 772 Implant
- **Doctor:** Dr. James John Horan, DMD, Board-Certified Periodontist
- **Address:** 900 SE Ocean Blvd., Suite A-103, Stuart, Florida 34994
- **Phone:** (772) 467-5268
- **Leads Email:** leads@772implant.com
- **Care Email:** care@772implant.com (auto-reply to patients)
- **Website:** https://772implant.com

### Office Hours
- Monday - Friday: 9:00 AM - 5:00 PM
- Saturday: 9:00 AM - 5:00 PM
- Sunday: Closed

### Credentials
- Board-Certified Periodontist
- ICOI Fellow (International Congress of Oral Implantologists)
- 30+ years of implant experience
- One Doctor, One Fee, One Location model

---

## 3. Design Language

### Aesthetic Direction
**"Coastal Luxury Meets Clinical Excellence"** — Think high-end dental spa in a beach town. Clean, airy, sophisticated but approachable. Avoids sterile "medical" aesthetics while maintaining trust signals.

### Color Palette
```
Primary Blue:      #1E4D7B (Deep Trust Blue - authority, reliability)
Secondary Teal:    #2A9D8F (Healing Teal - modern, fresh, calming)
Accent Gold:       #D4A853 (Warm Gold - premium, success, confidence)
Background:        #FAFCFD (Coastal White - clean, airy)
Surface:           #FFFFFF (Pure White - cards, elevated content)
Text Primary:      #1A1A2E (Deep Navy - readable, professional)
Text Secondary:   #5A6978 (Slate - secondary information)
Success Green:     #3CB371 (Medium Sea Green - positive actions)
Alert Coral:      #E76F51 (Soft Coral - gentle attention)
```

### Typography
- **Headings:** Playfair Display (serif) — Elegant, established, trustworthy
- **Body:** Inter (sans-serif) — Modern, clean, highly readable
- **Accent/Stats:** Inter Bold — Impactful numbers and CTAs

### Spatial System
- Base unit: 8px
- Section padding: 100px vertical (desktop), 60px (tablet), 48px (mobile)
- Container max-width: 1280px
- Card border-radius: 20px
- Button border-radius: 12px
- Generous whitespace to create "breathing room"

### Motion Philosophy
- **Scroll-triggered reveals:** Elements fade up gently as they enter viewport (400ms ease-out)
- **Hover states:** Subtle lifts and shadows (200ms transitions)
- **Hero animations:** Gentle parallax and text stagger on load
- **Micro-interactions:** Button presses, form focuses, card hovers
- **No jarring or aggressive animations** — calming, not distracting

---

## 4. Site Structure

### Page Architecture
```
/ (Homepage)
├── Hero with compelling imagery
├── Trust badges / certifications
├── Services overview grid
├── Why choose us / differentiators
├── Smile quiz CTA
├── Before/After gallery
├── Testimonials carousel
├── Meet Dr. Horan preview
├── FAQ accordion
├── Lead capture popup (one-time)
└── Footer with contact info

/services/
├── index.html (services overview)
├── dental-implants.html
├── all-on-4.html
├── full-mouth-dental-implants.html
├── cosmetic-dentistry.html
├── teeth-whitening.html
├── crowns-vs-veneers.html
├── dentures.html
├── partial-dentures.html
├── dental-flippers.html
├── laser-gum-treatment.html
├── gingivitis-treatment.html
├── periodontitis-treatment.html
├── implant-failure-treatment.html
└── financing.html

/about.html (Meet Dr. Horan)
├── contact.html (Contact form + map)
├── free-consultation.html (Lead capture form)
├── quiz.html (Smile assessment quiz)
└── admin/ (Protected area)
    ├── index.html (Login)
    └── dashboard.html (Lead management)
```

---

## 5. Features

### Lead Capture Popup (One-Time)
- **Trigger:** 15 seconds after page load OR on scroll exit (intent-based)
- **Display:** Once per session (cookie-based)
- **Content:** "Ready for Your New Smile?" headline, brief value prop, name/phone form
- **Dismiss:** X button or "No thanks" text link
- **Success:** Thank you message, confirmation that office will call

### Smile Assessment Quiz
- **Location:** /quiz.html (accessible from hero CTA)
- **Format:** Multi-step progressive disclosure (5-7 questions)
- **Output:** Personalized recommendation + consultation booking form
- **Data:** Captures quiz answers with contact info for lead scoring

### Forms Backend Integration
1. Form submits via AJAX
2. Data sent to Google Apps Script endpoint
3. Apps Script:
   - Appends row to Google Sheets
   - Sends email to leads@772implant.com
   - Sends auto-reply to patient from care@772implant.com
4. JSON response for success/error handling

---

## 6. Technical Stack

### Frontend
- **HTML5** - Semantic, accessible markup
- **CSS3** - Custom properties, flexbox, grid, animations
- **Vanilla JavaScript** - No framework dependencies
- **Google Fonts** - Playfair Display, Inter

### Backend (Serverless)
- **Google Apps Script** - Form handling, email, Sheets integration
- **Google Sheets** - Lead database
- **Gmail** - SMTP for notifications

---

## 7. SEO Strategy

### Meta Tags Per Page

**Homepage:**
- Title: "Dental Implants Stuart FL | Board-Certified Implant Dentist | 772 Implant"
- Description: "Transform your smile with dental implants in Stuart, FL. Dr. James John Horan offers affordable All-On-4, full-mouth implants & cosmetic dentistry. One doctor, one fee, one location. Free consultations available."

### Structured Data
- Schema.org LocalBusiness markup
- Dentist type with full contact information
- Opening hours, geo coordinates, price range
