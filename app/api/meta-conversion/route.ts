export async function POST(req: Request) {
  const body = await req.json(); // We read the body to consume the stream, though not strictly using payload values in this minimum viable implementation

  const pixelId = process.env.META_PIXEL_ID;
  const accessToken = process.env.META_ACCESS_TOKEN;

  await fetch(
    `https://graph.facebook.com/v18.0/${pixelId}/events?access_token=${accessToken}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        data: [
          {
            event_name: 'Lead',
            event_time: Math.floor(Date.now() / 1000),
            action_source: 'website',
            event_source_url: 'https://metacoastfinancial.com/apply',
          },
        ],
        test_event_code: 'TEST85182',
      }),
    }
  );

  return Response.json({ success: true });
}
