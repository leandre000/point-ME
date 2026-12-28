# Screens and their states

Every screen of the website app and the phone app, checked for five states. A state that cannot happen on a screen says so.

- **Loading:** a placeholder or spinner. After 4 seconds it explains that the server is waking up.
- **Empty:** Pim and one sentence that says what to do next.
- **Error:** a sentence in the person's language and "Try again". What was typed stays.
- **Offline:** the website shows a bar at the top and keeps the last data. The phone app shows the error with "Try again", and keeps the session.
- **Success:** the new state on the page, or "Saved.".

| Screen | Website | Phone app | Loading | Empty | Error and offline | Success |
|---|---|---|---|---|---|---|
| Sign in | `/login` | `login` | Button waits | Cannot happen | Under the field. The address stays | Opens the app |
| Join, forgot password | `/login`, then a button | `login`, then a button | Button waits | Cannot happen | Under the field. What was typed stays | Opens the app |
| First question | after the name | `login` | Button waits | Cannot happen | Under the name | Opens the chosen page |
| Home, my jobs | `/app` | `(tabs)/index`, `(tabs)/jobs` | Yes | "Nothing here yet" | Yes | Live list |
| Post a job | `/app/new` | `new` | Button waits | "Nobody near you offers this yet", with "Tell me" | Yes, text stays | Opens the job |
| Job, offers, chat, review | `/app/jobs/[id]` | `job/[id]` | Yes | "Asking people nearby", "Say hello" | Yes, message stays | Status changes |
| Jobs near me | `/app/work` | `index`, I offer help | Yes | "No jobs nearby right now" | Yes | "Your offer is with the client." |
| Worker profile | `/app/work/profile` | `worker` | With the account | Empty form | Yes, form stays | Opens the jobs |
| Person | `/app/people/[id]` | `person/[id]` | Yes | "No reviews yet." | Yes | Button changes |
| Alerts | `/app/alerts` | `alerts` | Yes | "Nothing new." | Yes | Marked as read when opened, or all at once |
| Account | `/app/account` | `profile` | With the account | Cannot happen | Yes | - |
| Your profile | `/app/account/profile` | `edit` | With the account | First letter instead of a photo | Yes, form stays | "Saved." |
| Settings | `/app/account/settings` | `settings` | Devices and blocked people | "You are signed in only here.", "Nobody." | In each card | Switch or list changes |
| Display | `/app/account/settings/display` | `display` | None needed | One theme is always chosen | None: it needs no server | Colours change at once |
| Privacy and data | `/app/account/privacy` | `privacy` | Button waits | Cannot happen | Yes | File downloads |
| PointMe Gold | `/gold` | Status only, on the Account tab (FR-46) | Yes | Cannot happen. "Cannot be bought now" when it is off | Yes, and a new price is shown before paying | "You are a Gold member until" |
| Staff: Gold | `/admin/gold` | On the website | Yes | "No payments found" | Yes | The new price and switch |
| Staff: ratings | `/admin/ratings` | On the website | Yes | "No ratings found" | Yes | The average and the months. A chosen comment says Hide |
| Rate PointMe | `/app/account/rate` | `rate` | Yes | The stars are empty | The reason. What was typed stays | "Thank you", and help from support for 1 or 2 stars |
| Plan | `/plan` | Status only (FR-46) | Yes | Cannot happen | Yes | "Plan active until" |
| Google return | `/login/google/done` | `google` | Spinner | Cannot happen | Says it did not finish | Opens the app |
| Ask Pim | Floating button after signing in, and "Ask a question" on the Help page | `help` | Its code loads on the first tap | Greeting and three questions that fit the page | Opens the Help page | An answer with one button and two more questions |
| Earned and Your level | Jobs near you on the website, Account in the app | `earnings`, `earnings-start` | Grey shapes | One next step before the first finished job. "No finished job in this time" for an empty period | The reason and Try again | Amount, bars, list and checklist |
| Get verified | `/app/verify` | `verify` | Grey shapes | "Not started", and "We will contact you to agree a place" while there is no place | The reason and Try again. A typed form stays | "Requested", then "Booked" with time and place, then "Checked" |
| Your work profile | `/app/work/details` | `details` | Grey shapes | One next step, and a button in each part | The reason beside the part. What was typed stays | The part shows the saved text |
| Endorse a worker | `/app/endorse/[link]` | Opens the website | Grey shapes | A link that no longer works says so | The reason. The note stays | "Thank you. (Name) will read it." |
| Public profile | `/p/[address]` | Opens the website | Made on the server | "This page is not open" | "PointMe is waking up" | The profile |
| Invite friends | `/app/invite` | `invite`, without the discount (FR-46) | Grey shapes | "Nobody yet", and "Invites are not open yet" while they are off | The reason. A typed code stays | "{name} invited you", and the number of invites that count |
| Invited by a friend | `/i/[code]` | Opens the website | Made on the server | An unknown code still lets the person join | Works without the name | The name and one button |
| Find | `/app/find` | `find` | Grey shapes | "Nothing found", with a button to post a job | The reason. The words stay | Services, then people nearby |
| Talk to a person | Inside Ask Pim | Inside `help` | The button waits | An empty message, the box to send the conversation is off | The text stays, with the reason | The request number and "My requests" |
| Contact support | `/contact` | `contact` | The form is there at once | Cannot happen | Under the form, with our email address. What was typed stays | "We received it. Your number: PM-0042" and what happens next |
| Report a security problem | `/security` | - | It is there at once | Cannot happen | Cannot happen | Our address, what to send, and what we promise |
| My requests | `/app/account/requests` | `requests` | Yes | "You have not written to us yet.", or "No request like that." for a search | Yes | The list, with "New answer" where our team wrote |
| One request | `/app/account/requests/42` | `request/[number]` | Yes | "We could not find that." | Yes. A typed message stays | The new message, or "Cancelled" |
| Support inbox (staff) | `/admin/support` | `support` tab, staff only | Yes | "Nothing here." | Yes | The answer in the list |
| Staff: Today | `/admin` | First tab, `today.tsx`, staff only | Yes | "Nothing is waiting. Well done." | Yes, with "Try again" | The numbers, the oldest first |
| Staff: the door (super admin) | Before every `/admin` page | Before the staff tabs, `staff/door.tsx` | Yes | Asks to choose a password | Under the field | The page they wanted |
| Staff: reports | `/admin/reports` | `reports` tab, admins only | Yes | "None open." | Yes, with "Sign in again" when the sign-in is too old | The report leaves the list |
| Staff pages: endorsements, invites, people, ID checks, jobs, plans, services, staff, activity log, system | `/admin/...` | No | Yes | One sentence | Yes, with "Sign in again" when the sign-in is too old | The list or the person shows the new state |
