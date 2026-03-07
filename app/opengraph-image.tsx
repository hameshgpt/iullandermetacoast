import { ImageResponse } from 'next/og';

// Route segment config
export const runtime = 'edge';

// Image metadata
export const alt = 'Protect What You\'ve Built. Grow It Smarter.';
export const size = {
    width: 1200,
    height: 630,
};

export const contentType = 'image/png';

export default async function Image() {
    return new ImageResponse(
        (
            <div
                style={{
                    background: 'linear-gradient(to bottom right, #0a192f, #112240, #172a45)',
                    width: '100%',
                    height: '100%',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'center',
                    padding: '80px',
                    textAlign: 'center',
                }}
            >
                <div
                    style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        marginBottom: '30px',
                        padding: '20px',
                    }}
                >
                    {/* Satori evaluates absolute URLs at runtime seamlessly */}
                    <img
                        src="https://metacoastfinancial.com/mcf_logo_final_transparent.png"
                        alt="Meta Coast"
                        style={{ height: '140px', objectFit: 'contain' }}
                    />
                </div>

                <div
                    style={{
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        fontSize: 72,
                        fontFamily: 'sans-serif',
                        color: 'white',
                        fontWeight: 800,
                        lineHeight: 1.1,
                        marginBottom: '20px',
                        letterSpacing: '-0.03em',
                    }}
                >
                    <span>Protect What You&apos;ve Built.</span>
                    <span>Grow It Smarter.</span>
                </div>

                <p
                    style={{
                        fontSize: 36,
                        fontFamily: 'sans-serif',
                        color: 'rgba(255, 255, 255, 0.8)',
                        margin: 0,
                        maxWidth: '800px',
                        lineHeight: 1.4,
                    }}
                >
                    A quick strategy call to see how this could be structured around your numbers.
                </p>

                <div style={{
                    position: 'absolute',
                    bottom: 40,
                    color: 'rgba(255,255,255,0.4)',
                    fontSize: 24,
                    fontWeight: 600
                }}>
                    metacoastfinancial.com
                </div>
            </div>
        ),
        {
            ...size,
        }
    );
}
