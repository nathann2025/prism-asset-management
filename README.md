# PROJECT INVEST website

A custom, privacy-focused multi-page site for PROJECT INVEST. The visual system uses an original local registry illustration, the existing three-bar mark, a dark editorial palette and system fonts. No analytics, ad trackers, third-party fonts or embedded maps are loaded.

## Run locally

Install Node.js 20 or newer. In this folder, run:

```sh
npm install
cp .env.example .env
```

Open `.env` and add the SMTP connection settings for the mailbox that receives mail at `info@projectinvestcapital.com`. The recipient is fixed in the server so form enquiries always go to that address. Keep `.env` private; it is excluded from Git. Then start the website:

```sh
npm start
```

Open `http://127.0.0.1:3000`. The contact form stays disabled until the SMTP settings are present and valid. A working SMTP mailbox is required before enquiries can be sent. Check readiness at `http://127.0.0.1:3000/api/contact/status`; it returns `{ "ready": true }` when delivery is configured.

## Contact form and privacy

The form requires a first name, last name, email address and message; a phone number is optional. The server validates the values, checks same-origin requests, limits repeated submissions and uses a hidden honeypot. It sends messages to `info@projectinvestcapital.com` using the SMTP relay configured in `.env`; it does not store enquiry messages in a database or write message content to application logs. The mail relay and destination mailbox may process or retain messages.

Before publication, confirm the company’s approved public email, mail provider, mailbox retention period and privacy contact. Update the privacy notice if the delivery arrangement changes. Never place SMTP credentials in HTML or JavaScript.

## Pages

- `index.html` — Overview
- `our-approach.html` — How to read company information
- `investment-services.html` — APE activity classification
- `company.html` — Legal and registry record
- `contact.html` — Short contact form and registered office
- `legal-notice.html` — Privacy and website information

## Before launch

The company details were supplied for this draft. Compare them with current RNE and RCS records and have the company review the copy. APE 6630Z is described as a classification, not proof of financial-services authorisation.

Add the final domain, canonical URLs, sitemap and hosting-specific security configuration after choosing a host. Use HTTPS in production and set the host and port environment variables for the hosting platform.
