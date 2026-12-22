// The body of each static page (WS-PG-2 to WS-PG-8), built from content (WS-PG-9). Pure: content is passed in.
import { esc } from "./worker/layout.mjs";
import { iconFor, iconSvg } from "./icons.mjs";
import { marker } from "./photo-html.mjs";
import { slug } from "./slug.mjs";

// Text with **bold** runs, escaped first so nothing in content can become markup.
export const rich = s => esc(s).replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>").replace(/\[([^\]]+)\]\((\/[a-z-]*)\)/g, '<a href="$2">$1</a>');
// FAQ text: the deadline and contact markers become the spots the page script fills (WS-PG-8).
const faqText = s => rich(s).replaceAll("{{deadline}}", '<span id="faq-deadline">the deadline on your invitation</span>').replaceAll("{{contact}}", '<span id="faq-contact" class="contact-lines">Contact details are coming soon.</span>');
const paragraphs = list => list.map(p => `<p>${rich(p)}</p>`).join("\n");

// Home (WS-PG-2).
export function home(c) {
  const h = c.HOME, story = h.loveStory;
  return `<section class="hero">
${marker("home")}
${marker("home-crest")}
<p class="when">${esc(h.dates)}</p>
<p class="where">${esc(h.place)}</p>
<div class="countdown" id="countdown" data-date="${esc(h.countdownDate)}" aria-live="off"><p class="cd-col"><span class="cd-n" data-unit="days">0</span><span class="cd-l" data-label="days">Days</span></p><p class="cd-col"><span class="cd-n" data-unit="hours">0</span><span class="cd-l" data-label="hours">Hours</span></p><p class="cd-col"><span class="cd-n" data-unit="minutes">0</span><span class="cd-l" data-label="minutes">Minutes</span></p><p class="cd-col"><span class="cd-n" data-unit="seconds">0</span><span class="cd-l" data-label="seconds">Seconds</span></p></div>
<p><a class="button" href="/rsvp">RSVP</a></p>
</section>${story.paragraphs.length ? `
<section class="story"><h2 class="section-title">Love Story</h2>${story.subtitle ? `\n<p class="subtitle">${esc(story.subtitle)}</p>` : ""}
${paragraphs(story.paragraphs)}</section>` : ""}`;
}

// WS-PG-3: the one gold line under each day heading: straight, thin, as a filled, tapered shape that is thin in the middle and swells toward both ends, which turn into a tight curl with a round tip like the tail of the monogram's J. Inline, decorative.
const DAY_RULE = `<svg class="day-rule" viewBox="0 0 220 24" width="220" height="24" aria-hidden="true" focusable="false" fill="#C9A646"><path d="M110.0 14.2 L110.4 14.3 L110.8 14.3 L111.2 14.3 L111.6 14.3 L112.0 14.3 L112.4 14.3 L112.8 14.3 L113.2 14.3 L113.6 14.3 L114.0 14.3 L114.4 14.3 L114.8 14.3 L115.2 14.3 L115.6 14.3 L116.0 14.3 L116.4 14.3 L116.8 14.3 L117.2 14.3 L117.6 14.3 L118.0 14.3 L118.4 14.3 L118.8 14.3 L119.2 14.3 L119.6 14.3 L120.0 14.3 L120.4 14.3 L120.8 14.3 L121.2 14.3 L121.6 14.3 L122.0 14.3 L122.4 14.3 L122.8 14.3 L123.2 14.3 L123.6 14.3 L124.0 14.3 L124.4 14.4 L124.8 14.4 L125.2 14.4 L125.6 14.4 L126.0 14.4 L126.4 14.4 L126.8 14.4 L127.2 14.4 L127.6 14.4 L128.0 14.4 L128.4 14.4 L128.8 14.4 L129.2 14.4 L129.6 14.4 L130.0 14.4 L130.4 14.4 L130.8 14.5 L131.2 14.5 L131.6 14.5 L132.0 14.5 L132.4 14.5 L132.8 14.5 L133.2 14.5 L133.6 14.5 L134.0 14.5 L134.4 14.5 L134.8 14.5 L135.2 14.5 L135.6 14.6 L136.0 14.6 L136.4 14.6 L136.8 14.6 L137.2 14.6 L137.6 14.6 L138.0 14.6 L138.4 14.6 L138.8 14.6 L139.2 14.6 L139.6 14.6 L140.0 14.7 L140.4 14.7 L140.8 14.7 L141.2 14.7 L141.6 14.7 L142.0 14.7 L142.4 14.7 L142.8 14.7 L143.2 14.7 L143.6 14.7 L144.0 14.7 L144.4 14.8 L144.8 14.8 L145.2 14.8 L145.6 14.8 L146.0 14.8 L146.4 14.8 L146.8 14.8 L147.2 14.8 L147.6 14.8 L148.0 14.8 L148.4 14.9 L148.8 14.9 L149.2 14.9 L149.6 14.9 L150.0 14.9 L150.4 14.9 L150.8 14.9 L151.2 14.9 L151.6 14.9 L152.0 14.9 L152.4 15.0 L152.8 15.0 L153.2 15.0 L153.6 15.0 L154.0 15.0 L154.4 15.0 L154.8 15.0 L155.2 15.0 L155.6 15.0 L156.0 15.0 L156.4 15.1 L156.8 15.1 L157.2 15.1 L157.6 15.1 L158.0 15.1 L158.4 15.1 L158.8 15.1 L159.2 15.1 L159.6 15.1 L160.0 15.1 L160.4 15.1 L160.8 15.2 L161.2 15.2 L161.6 15.2 L162.0 15.2 L162.4 15.2 L162.8 15.2 L163.2 15.2 L163.6 15.2 L164.0 15.2 L164.4 15.2 L164.8 15.2 L165.2 15.2 L165.6 15.3 L166.0 15.3 L166.4 15.3 L166.8 15.3 L167.2 15.3 L167.6 15.3 L168.0 15.3 L168.4 15.3 L168.8 15.3 L169.2 15.3 L169.6 15.3 L170.0 15.3 L170.4 15.3 L170.8 15.4 L171.2 15.4 L171.6 15.4 L172.0 15.4 L172.4 15.4 L172.8 15.4 L173.2 15.4 L173.6 15.4 L174.0 15.4 L174.4 15.4 L174.8 15.4 L175.2 15.4 L175.6 15.4 L176.0 15.4 L176.4 15.4 L176.8 15.4 L177.2 15.4 L177.6 15.4 L178.0 15.4 L178.4 15.5 L178.8 15.5 L179.2 15.5 L179.6 15.5 L180.0 15.5 L180.4 15.5 L180.8 15.5 L181.2 15.5 L181.6 15.5 L182.0 15.5 L182.4 15.5 L182.8 15.5 L183.1 15.5 L183.5 15.5 L183.9 15.6 L184.3 15.6 L184.7 15.6 L185.1 15.6 L185.4 15.7 L185.8 15.7 L186.2 15.8 L186.6 15.8 L186.9 15.9 L187.3 15.9 L187.7 16.0 L188.0 16.1 L188.4 16.2 L188.8 16.2 L189.1 16.3 L189.5 16.4 L189.8 16.5 L190.2 16.7 L190.5 16.8 L190.8 16.9 L191.2 17.1 L191.5 17.2 L191.8 17.4 L192.2 17.5 L192.5 17.7 L192.8 17.9 L193.1 18.1 L193.5 18.3 L193.8 18.5 L194.1 18.7 L194.4 18.9 L194.8 19.1 L195.1 19.3 L195.4 19.6 L195.7 19.8 L196.1 20.0 L196.4 20.2 L196.7 20.5 L197.1 20.7 L197.4 20.9 L197.8 21.1 L198.1 21.4 L198.5 21.6 L198.8 21.8 L199.2 22.0 L199.6 22.2 L200.0 22.4 L200.4 22.6 L200.8 22.7 L201.3 22.9 L201.7 23.0 L202.2 23.1 L202.7 23.2 L203.1 23.2 L203.6 23.2 L204.1 23.2 L204.6 23.1 L205.0 23.0 L205.5 22.9 L205.9 22.7 L206.4 22.5 L206.8 22.2 L207.2 21.9 L207.6 21.6 L207.9 21.3 L208.2 20.9 L208.5 20.4 L208.7 20.0 L208.9 19.5 L209.0 19.0 L209.0 18.5 L209.0 18.0 L209.0 17.5 L208.8 17.0 L208.6 16.6 L208.4 16.1 L208.1 15.7 L207.7 15.3 L207.3 15.0 L206.9 14.8 L206.4 14.6 L205.9 14.5 L205.4 14.5 L204.9 14.5 L204.4 14.6 L203.9 14.8 L203.5 15.1 L203.2 15.4 L204.0 16.4 L204.3 16.2 L204.5 16.0 L204.8 15.9 L205.1 15.9 L205.4 15.9 L205.7 15.9 L205.9 16.0 L206.2 16.1 L206.4 16.3 L206.7 16.5 L206.8 16.7 L207.0 17.0 L207.1 17.2 L207.2 17.5 L207.3 17.8 L207.3 18.1 L207.3 18.4 L207.2 18.7 L207.1 19.0 L207.0 19.2 L206.8 19.5 L206.7 19.7 L206.5 20.0 L206.2 20.2 L206.0 20.4 L205.7 20.5 L205.5 20.7 L205.2 20.8 L204.9 20.9 L204.6 20.9 L204.2 21.0 L203.9 21.0 L203.6 21.0 L203.3 21.0 L203.0 20.9 L202.6 20.9 L202.3 20.8 L202.0 20.7 L201.7 20.6 L201.4 20.4 L201.0 20.3 L200.7 20.1 L200.4 19.9 L200.1 19.7 L199.8 19.5 L199.5 19.3 L199.2 19.1 L198.9 18.8 L198.5 18.6 L198.2 18.4 L197.9 18.1 L197.6 17.9 L197.3 17.6 L197.0 17.4 L196.6 17.2 L196.3 16.9 L196.0 16.7 L195.6 16.4 L195.3 16.2 L195.0 16.0 L194.6 15.7 L194.3 15.5 L193.9 15.3 L193.5 15.0 L193.2 14.8 L192.8 14.6 L192.4 14.4 L192.0 14.2 L191.6 14.1 L191.2 13.9 L190.8 13.8 L190.3 13.6 L189.9 13.5 L189.5 13.4 L189.1 13.3 L188.7 13.2 L188.3 13.1 L187.8 13.0 L187.4 12.9 L187.0 12.8 L186.6 12.8 L186.2 12.7 L185.7 12.7 L185.3 12.7 L184.9 12.6 L184.5 12.6 L184.1 12.6 L183.7 12.6 L183.2 12.6 L182.8 12.5 L182.4 12.5 L182.0 12.5 L181.6 12.5 L181.2 12.5 L180.8 12.5 L180.4 12.5 L180.0 12.5 L179.6 12.5 L179.2 12.5 L178.8 12.5 L178.4 12.5 L178.0 12.6 L177.6 12.6 L177.2 12.6 L176.8 12.6 L176.4 12.6 L176.0 12.6 L175.6 12.6 L175.2 12.6 L174.8 12.6 L174.4 12.6 L174.0 12.6 L173.6 12.6 L173.2 12.6 L172.8 12.6 L172.4 12.6 L172.0 12.6 L171.6 12.6 L171.2 12.6 L170.8 12.6 L170.4 12.7 L170.0 12.7 L169.6 12.7 L169.2 12.7 L168.8 12.7 L168.4 12.7 L168.0 12.7 L167.6 12.7 L167.2 12.7 L166.8 12.7 L166.4 12.7 L166.0 12.7 L165.6 12.7 L165.2 12.8 L164.8 12.8 L164.4 12.8 L164.0 12.8 L163.6 12.8 L163.2 12.8 L162.8 12.8 L162.4 12.8 L162.0 12.8 L161.6 12.8 L161.2 12.8 L160.8 12.8 L160.4 12.9 L160.0 12.9 L159.6 12.9 L159.2 12.9 L158.8 12.9 L158.4 12.9 L158.0 12.9 L157.6 12.9 L157.2 12.9 L156.8 12.9 L156.4 12.9 L156.0 13.0 L155.6 13.0 L155.2 13.0 L154.8 13.0 L154.4 13.0 L154.0 13.0 L153.6 13.0 L153.2 13.0 L152.8 13.0 L152.4 13.0 L152.0 13.1 L151.6 13.1 L151.2 13.1 L150.8 13.1 L150.4 13.1 L150.0 13.1 L149.6 13.1 L149.2 13.1 L148.8 13.1 L148.4 13.1 L148.0 13.2 L147.6 13.2 L147.2 13.2 L146.8 13.2 L146.4 13.2 L146.0 13.2 L145.6 13.2 L145.2 13.2 L144.8 13.2 L144.4 13.2 L144.0 13.3 L143.6 13.3 L143.2 13.3 L142.8 13.3 L142.4 13.3 L142.0 13.3 L141.6 13.3 L141.2 13.3 L140.8 13.3 L140.4 13.3 L140.0 13.3 L139.6 13.4 L139.2 13.4 L138.8 13.4 L138.4 13.4 L138.0 13.4 L137.6 13.4 L137.2 13.4 L136.8 13.4 L136.4 13.4 L136.0 13.4 L135.6 13.4 L135.2 13.5 L134.8 13.5 L134.4 13.5 L134.0 13.5 L133.6 13.5 L133.2 13.5 L132.8 13.5 L132.4 13.5 L132.0 13.5 L131.6 13.5 L131.2 13.5 L130.8 13.5 L130.4 13.6 L130.0 13.6 L129.6 13.6 L129.2 13.6 L128.8 13.6 L128.4 13.6 L128.0 13.6 L127.6 13.6 L127.2 13.6 L126.8 13.6 L126.4 13.6 L126.0 13.6 L125.6 13.6 L125.2 13.6 L124.8 13.6 L124.4 13.6 L124.0 13.7 L123.6 13.7 L123.2 13.7 L122.8 13.7 L122.4 13.7 L122.0 13.7 L121.6 13.7 L121.2 13.7 L120.8 13.7 L120.4 13.7 L120.0 13.7 L119.6 13.7 L119.2 13.7 L118.8 13.7 L118.4 13.7 L118.0 13.7 L117.6 13.7 L117.2 13.7 L116.8 13.7 L116.4 13.7 L116.0 13.7 L115.6 13.7 L115.2 13.7 L114.8 13.7 L114.4 13.7 L114.0 13.7 L113.6 13.7 L113.2 13.7 L112.8 13.7 L112.4 13.7 L112.0 13.7 L111.6 13.7 L111.2 13.7 L110.8 13.7 L110.4 13.7 L110.0 13.8ZM205.3 15.9A1.7 1.7 0 1 0 201.9 15.9A1.7 1.7 0 1 0 205.3 15.9Z"/><path d="M110.0 14.2 L110.4 14.3 L110.8 14.3 L111.2 14.3 L111.6 14.3 L112.0 14.3 L112.4 14.3 L112.8 14.3 L113.2 14.3 L113.6 14.3 L114.0 14.3 L114.4 14.3 L114.8 14.3 L115.2 14.3 L115.6 14.3 L116.0 14.3 L116.4 14.3 L116.8 14.3 L117.2 14.3 L117.6 14.3 L118.0 14.3 L118.4 14.3 L118.8 14.3 L119.2 14.3 L119.6 14.3 L120.0 14.3 L120.4 14.3 L120.8 14.3 L121.2 14.3 L121.6 14.3 L122.0 14.3 L122.4 14.3 L122.8 14.3 L123.2 14.3 L123.6 14.3 L124.0 14.3 L124.4 14.4 L124.8 14.4 L125.2 14.4 L125.6 14.4 L126.0 14.4 L126.4 14.4 L126.8 14.4 L127.2 14.4 L127.6 14.4 L128.0 14.4 L128.4 14.4 L128.8 14.4 L129.2 14.4 L129.6 14.4 L130.0 14.4 L130.4 14.4 L130.8 14.5 L131.2 14.5 L131.6 14.5 L132.0 14.5 L132.4 14.5 L132.8 14.5 L133.2 14.5 L133.6 14.5 L134.0 14.5 L134.4 14.5 L134.8 14.5 L135.2 14.5 L135.6 14.6 L136.0 14.6 L136.4 14.6 L136.8 14.6 L137.2 14.6 L137.6 14.6 L138.0 14.6 L138.4 14.6 L138.8 14.6 L139.2 14.6 L139.6 14.6 L140.0 14.7 L140.4 14.7 L140.8 14.7 L141.2 14.7 L141.6 14.7 L142.0 14.7 L142.4 14.7 L142.8 14.7 L143.2 14.7 L143.6 14.7 L144.0 14.7 L144.4 14.8 L144.8 14.8 L145.2 14.8 L145.6 14.8 L146.0 14.8 L146.4 14.8 L146.8 14.8 L147.2 14.8 L147.6 14.8 L148.0 14.8 L148.4 14.9 L148.8 14.9 L149.2 14.9 L149.6 14.9 L150.0 14.9 L150.4 14.9 L150.8 14.9 L151.2 14.9 L151.6 14.9 L152.0 14.9 L152.4 15.0 L152.8 15.0 L153.2 15.0 L153.6 15.0 L154.0 15.0 L154.4 15.0 L154.8 15.0 L155.2 15.0 L155.6 15.0 L156.0 15.0 L156.4 15.1 L156.8 15.1 L157.2 15.1 L157.6 15.1 L158.0 15.1 L158.4 15.1 L158.8 15.1 L159.2 15.1 L159.6 15.1 L160.0 15.1 L160.4 15.1 L160.8 15.2 L161.2 15.2 L161.6 15.2 L162.0 15.2 L162.4 15.2 L162.8 15.2 L163.2 15.2 L163.6 15.2 L164.0 15.2 L164.4 15.2 L164.8 15.2 L165.2 15.2 L165.6 15.3 L166.0 15.3 L166.4 15.3 L166.8 15.3 L167.2 15.3 L167.6 15.3 L168.0 15.3 L168.4 15.3 L168.8 15.3 L169.2 15.3 L169.6 15.3 L170.0 15.3 L170.4 15.3 L170.8 15.4 L171.2 15.4 L171.6 15.4 L172.0 15.4 L172.4 15.4 L172.8 15.4 L173.2 15.4 L173.6 15.4 L174.0 15.4 L174.4 15.4 L174.8 15.4 L175.2 15.4 L175.6 15.4 L176.0 15.4 L176.4 15.4 L176.8 15.4 L177.2 15.4 L177.6 15.4 L178.0 15.4 L178.4 15.5 L178.8 15.5 L179.2 15.5 L179.6 15.5 L180.0 15.5 L180.4 15.5 L180.8 15.5 L181.2 15.5 L181.6 15.5 L182.0 15.5 L182.4 15.5 L182.8 15.5 L183.1 15.5 L183.5 15.5 L183.9 15.6 L184.3 15.6 L184.7 15.6 L185.1 15.6 L185.4 15.7 L185.8 15.7 L186.2 15.8 L186.6 15.8 L186.9 15.9 L187.3 15.9 L187.7 16.0 L188.0 16.1 L188.4 16.2 L188.8 16.2 L189.1 16.3 L189.5 16.4 L189.8 16.5 L190.2 16.7 L190.5 16.8 L190.8 16.9 L191.2 17.1 L191.5 17.2 L191.8 17.4 L192.2 17.5 L192.5 17.7 L192.8 17.9 L193.1 18.1 L193.5 18.3 L193.8 18.5 L194.1 18.7 L194.4 18.9 L194.8 19.1 L195.1 19.3 L195.4 19.6 L195.7 19.8 L196.1 20.0 L196.4 20.2 L196.7 20.5 L197.1 20.7 L197.4 20.9 L197.8 21.1 L198.1 21.4 L198.5 21.6 L198.8 21.8 L199.2 22.0 L199.6 22.2 L200.0 22.4 L200.4 22.6 L200.8 22.7 L201.3 22.9 L201.7 23.0 L202.2 23.1 L202.7 23.2 L203.1 23.2 L203.6 23.2 L204.1 23.2 L204.6 23.1 L205.0 23.0 L205.5 22.9 L205.9 22.7 L206.4 22.5 L206.8 22.2 L207.2 21.9 L207.6 21.6 L207.9 21.3 L208.2 20.9 L208.5 20.4 L208.7 20.0 L208.9 19.5 L209.0 19.0 L209.0 18.5 L209.0 18.0 L209.0 17.5 L208.8 17.0 L208.6 16.6 L208.4 16.1 L208.1 15.7 L207.7 15.3 L207.3 15.0 L206.9 14.8 L206.4 14.6 L205.9 14.5 L205.4 14.5 L204.9 14.5 L204.4 14.6 L203.9 14.8 L203.5 15.1 L203.2 15.4 L204.0 16.4 L204.3 16.2 L204.5 16.0 L204.8 15.9 L205.1 15.9 L205.4 15.9 L205.7 15.9 L205.9 16.0 L206.2 16.1 L206.4 16.3 L206.7 16.5 L206.8 16.7 L207.0 17.0 L207.1 17.2 L207.2 17.5 L207.3 17.8 L207.3 18.1 L207.3 18.4 L207.2 18.7 L207.1 19.0 L207.0 19.2 L206.8 19.5 L206.7 19.7 L206.5 20.0 L206.2 20.2 L206.0 20.4 L205.7 20.5 L205.5 20.7 L205.2 20.8 L204.9 20.9 L204.6 20.9 L204.2 21.0 L203.9 21.0 L203.6 21.0 L203.3 21.0 L203.0 20.9 L202.6 20.9 L202.3 20.8 L202.0 20.7 L201.7 20.6 L201.4 20.4 L201.0 20.3 L200.7 20.1 L200.4 19.9 L200.1 19.7 L199.8 19.5 L199.5 19.3 L199.2 19.1 L198.9 18.8 L198.5 18.6 L198.2 18.4 L197.9 18.1 L197.6 17.9 L197.3 17.6 L197.0 17.4 L196.6 17.2 L196.3 16.9 L196.0 16.7 L195.6 16.4 L195.3 16.2 L195.0 16.0 L194.6 15.7 L194.3 15.5 L193.9 15.3 L193.5 15.0 L193.2 14.8 L192.8 14.6 L192.4 14.4 L192.0 14.2 L191.6 14.1 L191.2 13.9 L190.8 13.8 L190.3 13.6 L189.9 13.5 L189.5 13.4 L189.1 13.3 L188.7 13.2 L188.3 13.1 L187.8 13.0 L187.4 12.9 L187.0 12.8 L186.6 12.8 L186.2 12.7 L185.7 12.7 L185.3 12.7 L184.9 12.6 L184.5 12.6 L184.1 12.6 L183.7 12.6 L183.2 12.6 L182.8 12.5 L182.4 12.5 L182.0 12.5 L181.6 12.5 L181.2 12.5 L180.8 12.5 L180.4 12.5 L180.0 12.5 L179.6 12.5 L179.2 12.5 L178.8 12.5 L178.4 12.5 L178.0 12.6 L177.6 12.6 L177.2 12.6 L176.8 12.6 L176.4 12.6 L176.0 12.6 L175.6 12.6 L175.2 12.6 L174.8 12.6 L174.4 12.6 L174.0 12.6 L173.6 12.6 L173.2 12.6 L172.8 12.6 L172.4 12.6 L172.0 12.6 L171.6 12.6 L171.2 12.6 L170.8 12.6 L170.4 12.7 L170.0 12.7 L169.6 12.7 L169.2 12.7 L168.8 12.7 L168.4 12.7 L168.0 12.7 L167.6 12.7 L167.2 12.7 L166.8 12.7 L166.4 12.7 L166.0 12.7 L165.6 12.7 L165.2 12.8 L164.8 12.8 L164.4 12.8 L164.0 12.8 L163.6 12.8 L163.2 12.8 L162.8 12.8 L162.4 12.8 L162.0 12.8 L161.6 12.8 L161.2 12.8 L160.8 12.8 L160.4 12.9 L160.0 12.9 L159.6 12.9 L159.2 12.9 L158.8 12.9 L158.4 12.9 L158.0 12.9 L157.6 12.9 L157.2 12.9 L156.8 12.9 L156.4 12.9 L156.0 13.0 L155.6 13.0 L155.2 13.0 L154.8 13.0 L154.4 13.0 L154.0 13.0 L153.6 13.0 L153.2 13.0 L152.8 13.0 L152.4 13.0 L152.0 13.1 L151.6 13.1 L151.2 13.1 L150.8 13.1 L150.4 13.1 L150.0 13.1 L149.6 13.1 L149.2 13.1 L148.8 13.1 L148.4 13.1 L148.0 13.2 L147.6 13.2 L147.2 13.2 L146.8 13.2 L146.4 13.2 L146.0 13.2 L145.6 13.2 L145.2 13.2 L144.8 13.2 L144.4 13.2 L144.0 13.3 L143.6 13.3 L143.2 13.3 L142.8 13.3 L142.4 13.3 L142.0 13.3 L141.6 13.3 L141.2 13.3 L140.8 13.3 L140.4 13.3 L140.0 13.3 L139.6 13.4 L139.2 13.4 L138.8 13.4 L138.4 13.4 L138.0 13.4 L137.6 13.4 L137.2 13.4 L136.8 13.4 L136.4 13.4 L136.0 13.4 L135.6 13.4 L135.2 13.5 L134.8 13.5 L134.4 13.5 L134.0 13.5 L133.6 13.5 L133.2 13.5 L132.8 13.5 L132.4 13.5 L132.0 13.5 L131.6 13.5 L131.2 13.5 L130.8 13.5 L130.4 13.6 L130.0 13.6 L129.6 13.6 L129.2 13.6 L128.8 13.6 L128.4 13.6 L128.0 13.6 L127.6 13.6 L127.2 13.6 L126.8 13.6 L126.4 13.6 L126.0 13.6 L125.6 13.6 L125.2 13.6 L124.8 13.6 L124.4 13.6 L124.0 13.7 L123.6 13.7 L123.2 13.7 L122.8 13.7 L122.4 13.7 L122.0 13.7 L121.6 13.7 L121.2 13.7 L120.8 13.7 L120.4 13.7 L120.0 13.7 L119.6 13.7 L119.2 13.7 L118.8 13.7 L118.4 13.7 L118.0 13.7 L117.6 13.7 L117.2 13.7 L116.8 13.7 L116.4 13.7 L116.0 13.7 L115.6 13.7 L115.2 13.7 L114.8 13.7 L114.4 13.7 L114.0 13.7 L113.6 13.7 L113.2 13.7 L112.8 13.7 L112.4 13.7 L112.0 13.7 L111.6 13.7 L111.2 13.7 L110.8 13.7 L110.4 13.7 L110.0 13.8ZM205.3 15.9A1.7 1.7 0 1 0 201.9 15.9A1.7 1.7 0 1 0 205.3 15.9Z" transform="translate(220 0) scale(-1 1)"/></svg>`;

// Schedule (WS-PG-3): each event has a thin black-and-white icon above its name (WS-PG-13).
export function schedule(c) {
  if (!c.EVENTS.length) return `<h1 class="page-title">Schedule</h1>\n<p class="coming">The schedule will be posted here soon.</p>`;
  const days = c.EVENTS.map(d => `<section class="day"><h2 class="day-title">${esc(d.day)}</h2>
${DAY_RULE}
${d.items.map(e => `<article class="event">
<h3>${iconSvg(iconFor(e))}${esc(e.name)}</h3>
<p class="time">${esc(e.time)}</p>${e.venue ? `\n<p class="venue">${esc(e.venue)}</p>` : ""}${e.address ? `\n<p class="address">${esc(e.address)}</p>` : ""}${e.attire ? `\n<p class="attire">Attire: ${esc(e.attire)}</p>` : ""}${e.notes ? `\n<p>${rich(e.notes)}</p>` : ""}
</article>`).join("\n")}</section>`).join("\n");
  return `<h1 class="page-title">Schedule</h1>\n${days}`;
}

// Guest Accommodation (WS-PG-4).
export function accommodation(c) {
  if (!c.ACCOMMODATION.length) return `<h1 class="page-title">Guest Accommodation</h1>\n<p class="coming">Details about where we’ll stay are coming soon.</p>`;
  return `<h1 class="page-title">Guest Accommodation</h1>\n${c.ACCOMMODATION.map(b => `<section class="block">
<h2 class="section-title">${esc(b.heading)}</h2>
${marker(`accommodation:${b.id || slug(b.name)}`)}
<p class="strong">${esc(b.name)}</p>${b.address ? `\n<p>${esc(b.address)}</p>` : ""}${b.text ? `\n<p>${rich(b.text)}</p>` : ""}${b.url ? `\n<p><a class="button" href="${esc(b.url)}" target="_blank" rel="noopener">View</a></p>` : ""}
</section>`).join("\n")}`;
}

// Wedding Party (WS-PG-5).
export function weddingParty(c) {
  return `<h1 class="page-title">Wedding Party</h1>
<ul class="party-grid">
${c.WEDDING_PARTY.map(p => `<li>${marker(`party:${p.id || slug(p.name)}`)}<span class="person">${esc(p.name)}</span><span class="role">${esc(p.role)}</span></li>`).join("\n")}
</ul>`;
}

// Vendors (WS-PG-15): one block per vendor with its photo, type, name, description and Instagram link.
export function vendors(c) {
  if (!c.VENDORS.length) return `<h1 class="page-title">Vendors</h1>\n<p class="coming">The people behind our celebration will be listed here soon.</p>`;
  return `<h1 class="page-title">Vendors</h1>
<p class="intro">The people who are making our celebration what it is.</p>
<ul class="vendor-list">
${c.VENDORS.map(v => `<li class="vendor">${marker(`vendor:${v.id || slug(v.name)}`)}
<p class="vendor-type">${esc(v.type)}</p>
<h2 class="vendor-name">${esc(v.name)}</h2>${v.description ? `\n<p>${rich(v.description)}</p>` : ""}${v.instagram ? `\n<p><a class="button small" href="https://www.instagram.com/${esc(v.instagram)}/" target="_blank" rel="noopener">Instagram @${esc(v.instagram)}</a></p>` : ""}</li>`).join("\n")}
</ul>`;
}

// The attire lines of one entry.
const attireLines = a => a.line ? `<p>${esc(a.line)}</p>` : `<p><strong>Ladies:</strong> ${esc(a.ladies || "")}</p>\n<p><strong>Gentlemen:</strong> ${esc(a.gentlemen || "")}</p>`;

// Wedding Attire (WS-PG-6).
export function attire(c) {
  if (!c.ATTIRE.length) return `<h1 class="page-title">Wedding Attire</h1>\n<p class="coming">What to wear will be posted here soon.</p>`;
  return `<h1 class="page-title">Wedding Attire</h1>
${c.ATTIRE.map(a => `<section class="block"><h2 class="section-title">${esc(a.event)}</h2>\n${marker(`attire:${a.id || slug(a.event)}`)}\n${a.look ? `<p class="strong">${esc(a.look)}</p>\n` : ""}${attireLines(a)}</section>`).join("\n")}
${marker("attire-note")}`;
}

// Things To Do (WS-PG-7).
export function thingsToDo(c) {
  if (!c.THINGS_TO_DO.length) return `<h1 class="page-title">Things To Do</h1>\n${marker("map")}\n<p class="coming">Ideas for your trip will be posted here soon.</p>`;
  return `<h1 class="page-title">Things To Do</h1>
${marker("map")}
<ol class="places">
${c.THINGS_TO_DO.map(t => `<li><h2>${esc(t.name)}</h2>
<p class="region">${esc(t.region)}</p>
<p>${esc(t.blurb)}</p>
<p><strong>Main Attractions:</strong> ${esc(t.attractions)}</p>${t.url ? `\n<p><a class="button small" href="${esc(t.url)}" target="_blank" rel="noopener">View</a></p>` : ""}</li>`).join("\n")}
</ol>`;
}

// The dress-code list (WS-PG-8) built from the attire content: a line per event, as on the Wedding Attire page.
const dressList = c => c.ATTIRE.map(a => `<p><strong>${esc([a.date, a.event].filter(Boolean).join(" | "))}${a.look ? ` — ${esc(a.look)}` : ""}</strong><br>${
  a.line ? esc(a.line) : [a.ladies && `Ladies: ${esc(a.ladies)}`, a.gentlemen && `Gentlemen: ${esc(a.gentlemen)}`].filter(Boolean).join("<br>")}</p>`).join("\n");

// FAQs (WS-PG-8): collapsed details elements, so they open by click or keyboard even without scripts.
export function faqs(c) {
  if (!c.FAQS.length) return `<h1 class="page-title">FAQs</h1>\n<p class="coming">Answers to common questions will be posted here soon.</p>`;
  const part = (c, x) => typeof x === "string" ? `<p>${faqText(x)}</p>` : x.dress ? dressList(c) : "";
  const body = f => f.answer ? f.answer.map(x => part(c, x)).join("\n") : "<p>Answer coming soon.</p>";
  return `<h1 class="page-title">FAQs</h1>
<div class="faqs">
${c.FAQS.map(f => `<details id="${esc(f.id)}"><summary><h2>${esc(f.q)}</h2></summary>\n<div class="answer">${body(f)}</div></details>`).join("\n")}
</div>`;
}
