# StudioOS — Privacy Policy

**Applies to:** StudioOS version 1.0.0 and all 1.x releases
**Last updated:** [DATE OF PUBLICATION — TO BE COMPLETED BY LICENSOR]

---

## The short version

StudioOS runs entirely on your own device. It has no accounts, no analytics, no
telemetry, and it makes no network requests. Nothing you type into StudioOS is
sent anywhere, and the people who make StudioOS cannot see it.

Everything below is a description of what the software actually does.

---

## 1. How StudioOS operates

StudioOS is a self-contained folder of files that you open in your own browser.
There is no server component, no hosted service and no online account.

- **The application makes no network requests.** No content delivery network, no
  web fonts, no analytics endpoint, no error reporting, no licence check, no
  update check.
- **This is verified, not merely asserted.** Every request the application makes
  is measured during automated testing in three browser engines, and the expected
  count is zero. That check runs as part of the release test suite.
- **There is no account system.** There is nothing to register, nothing to log in
  to, and no identifier associated with you.
- **There is no licence enforcement or digital rights management**, so the
  software never contacts anyone to validate a purchase.

## 2. What StudioOS collects

**The application collects nothing.**

No analytics are built into StudioOS. No telemetry is collected by StudioOS. No
usage data, crash reports, device identifiers, IP addresses, or personal
information are transmitted by the application itself.

There is no opt-out, because there is nothing to opt out of.

## 3. Where your data is stored

StudioOS stores your workspace — projects, tasks, notes, prompts, resources, your
studio profile and your preferences — in your browser's **local storage**
(`localStorage`) on the device where you use it.

Practical consequences you should understand:

- **The data stays on your device.** It is not uploaded, synchronised, or copied
  anywhere by the application.
- **Storage is keyed to the location you opened StudioOS from.** Moving or
  renaming the folder presents an empty workspace. The old data is not deleted,
  but it is associated with the previous location.
- **It is stored unencrypted.** StudioOS does not encrypt browser storage. Anyone
  with access to your device and browser profile can read it. If you handle
  information subject to a confidentiality obligation, consider whether that is
  acceptable in your circumstances.
- **Clearing your browsing data deletes it.** So does using a browser profile
  that does not retain storage. Some private or incognito modes refuse storage
  entirely; StudioOS tells you when a write fails rather than losing your work
  silently.
- **It does not travel with the folder.** Copying the folder copies the
  application, not your workspace.

A small, separate browser-storage entry records your chosen colour theme so the
correct theme is applied before the first paint. It holds a single value —
light, dark, or follow-system — and nothing else.

## 4. Exported backup files

StudioOS can export your entire workspace to a file. That file:

- is written by your browser to wherever you choose to save it;
- is **plain, unencrypted JSON** — readable by anyone who opens it;
- is **never uploaded anywhere** by StudioOS;
- is entirely under your control once it exists.

**Where a backup goes afterwards is your decision.** If you place it in a cloud
drive, email it to yourself, or copy it to external storage, the privacy and
security terms of that service or medium apply to it. Treat a backup with the
same care as the client information it contains.

## 5. Information about your own clients

If you record client names, contact details or notes in StudioOS, that
information is stored in the same local browser storage described above.

**You are the controller of that information.** StudioOS is a tool you run on
your own device; the makers of StudioOS neither receive nor process it. Any
obligation you have to the people whose information you hold — under contract,
professional obligation, or data protection law — remains yours, and StudioOS
does not discharge it for you.

## 6. Services outside the application

This policy describes the StudioOS application. Other things around it are
operated separately and have their own policies:

- **Payment providers and distribution platforms.** Buying StudioOS involves a
  payment provider or a storefront, which will collect the information it needs
  to process your purchase — typically your name, email address, billing details
  and payment information. That processing is governed by **that provider's own
  privacy policy**, not by this one.
- **The product website.** Any website operated by or on behalf of the licensor
  may collect information under its own separate privacy policy.
- **Email support.** If you contact support by email, your message and email
  address are received and stored by the email provider used for support, and
  retained for as long as needed to handle your enquiry.

None of these are part of the application, and none of them receive your
workspace data — because the application does not transmit it.

## 7. Children

StudioOS is business software for professional photographers and is not directed
at children. The application collects no information from anyone, including
children.

## 8. Regulatory position

StudioOS is designed so that the application processes no personal data on the
licensor's behalf: it runs locally, transmits nothing, and the licensor receives
nothing.

**No specific regulatory compliance certification is claimed here.** No statement
in this policy should be read as a verified assertion of compliance with the
GDPR, UK GDPR, CCPA/CPRA, HIPAA, or any other framework. Whether and how such a
framework applies to *your* use of StudioOS — particularly where you record other
people's information — depends on your jurisdiction and your circumstances, and
is an assessment for you and, if appropriate, your legal adviser.

What is stated above is a factual description of the software's behaviour, which
you or an adviser can verify by inspecting the source or by running the test
suite.

## 9. Changes to this policy

If this policy changes, the revised version will accompany the release it
applies to. Because StudioOS has no network access and no account system, there
is no mechanism for notifying you in the application; the current policy is the
one included with the copy you hold.

## 10. Contact

Questions about this policy:

- **Email:** [PRIVACY / SUPPORT EMAIL ADDRESS — TO BE COMPLETED BY LICENSOR]
- **Licensor:** [LICENSOR LEGAL NAME — TO BE COMPLETED BY LICENSOR]
- **Address:** [REGISTERED ADDRESS — TO BE COMPLETED BY LICENSOR]

---

Related: [`../LICENSE`](../LICENSE) · [`../SECURITY.md`](../SECURITY.md) ·
[`TERMS-OF-SALE.md`](TERMS-OF-SALE.md)
