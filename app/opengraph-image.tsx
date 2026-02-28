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
                        marginBottom: '40px',
                        backgroundColor: 'rgba(255, 255, 255, 0.1)',
                        padding: '20px',
                        borderRadius: '20px',
                    }}
                >
                    <div style={{
                        color: 'white',
                        fontSize: 60,
                        fontWeight: 'bold',
                        letterSpacing: '-0.02em',
                        alignItems: 'center',
                        justifyContent: 'center',
                        display: 'flex',
                    }}>
                        <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ marginRight: 16 }}>
                            <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"></path>
                        </svg>
                        Meta Coast Financial
                    </div>
                </div>

                <h1
                    style={{
                        fontSize: 72,
                        fontFamily: 'sans-serif',
                        color: 'white',
                        fontWeight: 800,
                        lineHeight: 1.1,
                        marginBottom: '20px',
                        letterSpacing: '-0.03em',
                        maxWidth: '1000px',
                    }}
                >
                    Protect What You&apos;ve Built.
                    <br />
                    Grow It Smarter.
                </h1>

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
                    metacoast-iullander.com
                </div>
            </div>
        ),
        {
            ...size,
        }
    );
}
