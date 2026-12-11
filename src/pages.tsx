export function Privacy() {
  return (
    <main id="main" className="wrap page" tabIndex={-1}>
      <h1>Privacy notice</h1>
      <p className="sub">Last updated 10 December 2026</p>
      <h2>Summary</h2>
      <p>ReadyForSurgery does not collect any information about you. Nothing you tick, type or choose is sent to us or anyone else.</p>
      <h2>What is stored, and where</h2>
      <ul>
        <li><strong>Your operation type, checklist ticks, your own items, chosen questions, operation date and text-size setting</strong> are saved in your web browser on your own device, so they are still there when you come back.</li>
        <li><strong>Calendar reminders and your PDF plan</strong> are created on your device and downloaded straight to it. We never see them.</li>
        <li>We don't ask for your name, NHS number, symptoms or any other health details. Please don't type them into the free-text boxes.</li>
        <li><strong>No cookies, analytics or advertising trackers</strong> are used.</li>
      </ul>
      <h2>Hosting</h2>
      <p>The website files are served by our hosting provider (Vercel). Like any web host, it may keep short-lived technical logs, such as IP address and time of request, to run and secure the service. We don't use these logs to identify you.</p>
      <h2>Removing your data</h2>
      <p>Choose <em>Clear everything</em> in step 5, or clear this site's data in your browser settings.</p>
      <h2>Contact</h2>
      <p>Questions about privacy: <a href="mailto:kjelili@gmail.com">kjelili@gmail.com</a> (kjelili@gmail.com).</p>
      <p><a href="#">Back to ReadyForSurgery</a></p>
    </main>
  )
}

export function AccessibilityStatement() {
  return (
    <main id="main" className="wrap page" tabIndex={-1}>
      <h1>Accessibility statement</h1>
      <p className="sub">Last updated 10 December 2026</p>
      <p>We want as many people as possible to be able to use ReadyForSurgery. You should be able to:</p>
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
        <li>An easy-read version and other languages are not available yet.</li>
      </ul>
      <h2>Feedback</h2>
      <p>If you find a problem, email <a href="mailto:kjelili@gmail.com">kjelili@gmail.com</a> (kjelili@gmail.com). We aim to reply within 5 working days.</p>
      <p><a href="#">Back to ReadyForSurgery</a></p>
    </main>
  )
}
