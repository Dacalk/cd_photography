export const STUDIO_DEFAULTS = {
  studio_name: 'Charitha Dissanayaka Photography',
  studio_email: 'charithadissanayaka5290@gmail.com',
  studio_phone: '+94 71 000 0000',
  contact_address: 'Colombo, Sri Lanka',
  hero_eyebrow: 'COLOMBO · ISLANDWIDE SRI LANKA',
  hero_headline: 'Moments Framed Forever.',
  hero_subtitle:
    'Editorial graduation, portrait, birthday, and event photography crafted in natural light across Sri Lanka.',
  hero_primary_cta: 'Request a Shoot',
  hero_secondary_cta: 'Explore Portfolio',
  about_heading: 'About Charitha Dissanayaka',
  about_bio:
    'Based in Colombo and covering events islandwide, Charitha Dissanayaka Photography blends calm direction with editorial color grading to deliver timeless high-resolution galleries.',
  portfolio_heading: 'Selected Work',
  closing_cta_headline: 'Ready to frame your next milestone?',
  marquee_phrases: [
    'Graduation Sessions',
    'Editorial Portraits',
    'Events & Functions',
    'Birthday Celebrations',
    'Islandwide Coverage',
  ],
  ticker_items: [
    '500+ Sessions Shot',
    'High-Res Color-Graded Galleries',
    'Fast Turnaround',
    'Islandwide Coverage',
  ],
  a5_footer_notes:
    'Thank you for choosing Charitha Dissanayaka Photography. Final high-resolution galleries are delivered within the agreed turnaround window.',
  site_title: 'Charitha Dissanayaka Photography',
  meta_description:
    'Editorial graduation, portrait, birthday, and event photography in Colombo and islandwide Sri Lanka by Charitha Dissanayaka.',
  email_templates: {
    booking_received: {
      subject: 'We received your shoot request — Charitha Dissanayaka Photography',
      body: 'Hi {{client_name}},\n\nThank you for reaching out! We have received your shoot request for {{shoot_type}} on {{event_date}} and will get back to you shortly.\n\nWarm regards,\nCharitha Dissanayaka Photography',
    },
    booking_confirmed: {
      subject: 'Your session is confirmed — {{booking_ref}}',
      body: 'Hi {{client_name}},\n\nYour {{shoot_type}} session on {{event_date}} at {{location}} is officially confirmed. We look forward to capturing your moments!\n\nWarm regards,\nCharitha Dissanayaka Photography',
    },
    quotation_sent: {
      subject: 'Your custom photography quotation — {{quote_ref}}',
      body: 'Hi {{client_name}},\n\nPlease find your custom quotation attached for {{shoot_type}}. Let us know if you have any questions or would like to confirm your date.\n\nWarm regards,\nCharitha Dissanayaka Photography',
    },
    payment_received: {
      subject: 'Payment received — Thank you!',
      body: 'Hi {{client_name}},\n\nWe have recorded your payment for booking {{booking_ref}}. Thank you for your trust!\n\nWarm regards,\nCharitha Dissanayaka Photography',
    },
    review_request: {
      subject: 'How was your experience with Charitha Dissanayaka Photography?',
      body: 'Hi {{client_name}},\n\nWe hope you loved your gallery! If you have a moment, we would truly appreciate a short review of your session.\n\nWarm regards,\nCharitha Dissanayaka Photography',
    },
  },
} as const
