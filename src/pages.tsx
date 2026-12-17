export function Privacy() {
  return (
    <main id="main" className="wrap page" tabIndex={-1}>
      <h1>Privacy notice</h1>
      <p className="sub">Last updated 15 December 2026</p>
      <h2>Summary</h2>
      <p>ReadyForMySurgery does not collect any information about you. Nothing you tick, type or choose is sent to us or anyone else.</p>
      <h2>What is stored, and where</h2>
      <ul>
        <li><strong>Your operation type, checklist ticks, your own items, chosen questions, operation date and text-size setting</strong> are saved in your web browser on your own device, so they are still there when you come back.</li>
        <li><strong>Calendar reminders and your PDF plan</strong> are created on your device and downloaded straight to it. We never see them.</li>
        <li><strong>Your referral date and the hospital card details</strong> (medicines, allergies, health conditions, support needs, a contact person and dates you are away) are health information. They are kept only in this browser on this device, never sent to us, and you can delete them at any time with <em>Clear everything</em>. If you share this device, clear them after printing your card.</li>
        <li><strong>Your details for messages</strong> (name, date of birth, NHS number, hospital number and contact details) are only used to fill in messages you choose to send to your hospital or ICB. They are kept in memory and cleared when you close the page, unless you tick <em>Remember these details on this device</em>. Anything you type about how your condition has changed goes only into your message and is not saved.</li>
        <li><strong>Your record of replies</strong> (dates you contacted the hospital, and how) is saved on this device so you can show it later.</li>
        <li><strong>Hospital letters you paste into the letter reader, and messages you paste into the scam check,</strong> are read on this device only. They are never saved or sent anywhere.</li>
        <li><strong>Messages are sent by you</strong>, through your own email app, the hospital's form, or by copying and pasting. We never send anything for you and never see what you send.</li>
        <li><strong>No cookies, analytics or advertising trackers</strong> are used.</li>
      </ul>
      <h2>Hosting</h2>
      <p>The website files are served by our hosting provider (Vercel). Like any web host, it may keep short-lived technical logs, such as IP address and time of request, to run and secure the service. We don't use these logs to identify you.</p>
      <h2>Removing your data</h2>
      <p>Choose <em>Clear everything</em> under More, or clear this site's data in your browser settings.</p>
      <h2>Contact</h2>
      <p>Phone <a href="tel:+447936954484">+44 7936 954484</a> or email <a href="mailto:contact@kjelili.com">contact@kjelili.com</a>. If you contact us, we use your name and contact details only to reply to you, and we keep them no longer than we need to. Please don't send medical details: we can't give medical advice.</p>
      <p><a href="#">Back to ReadyForMySurgery</a></p>
    </main>
  )
}

export function AccessibilityStatement() {
  return (
    <main id="main" className="wrap page" tabIndex={-1}>
      <h1>Accessibility statement</h1>
      <p className="sub">Last updated 10 December 2026</p>
      <p>We want as many people as possible to be able to use ReadyForMySurgery. You should be able to:</p>
      <ul>
        <li>make the text larger with the <em>Larger text</em> button, or zoom up to 400% without text spilling off the screen</li>
        <li>use everything with a keyboard only</li>
        <li>use it with a screen reader, such as NVDA, JAWS, VoiceOver or TalkBack</li>
        <li>use it on a phone, tablet or computer, including when you are offline once it has loaded</li>
      </ul>
      <p>We have tried to keep the language plain and the steps short.</p>
      <h2>Compliance status</h2>
      <p>We aim to meet the Web Content Accessibility Guidelines (WCAG) 2.2 at level AA. Every release is tested automatically with the axe accessibility engine. We haven't yet had an independent manual audit.</p>
      <h2>Known limitations</h2>
      <ul>
        <li>The downloadable PDF plan is not yet a fully tagged, accessible PDF. All of its content is also available on the web page.</li>
        <li>Easy read wording covers the main guidance and the waiting list tools; some help text is in standard wording only. Other languages are not available yet.</li>
      </ul>
      <h2>Feedback</h2>
      <p>If you find a problem, email <a href="mailto:contact@kjelili.com">contact@kjelili.com</a> or phone <a href="tel:+447936954484">+44 7936 954484</a>. We aim to reply within 5 working days.</p>
      <p><a href="#">Back to ReadyForMySurgery</a></p>
    </main>
  )
}
