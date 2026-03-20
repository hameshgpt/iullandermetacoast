import { ImageResponse } from 'next/og';

// Route segment config
export const runtime = 'edge';

// Image metadata
export const alt = 'Meta Coast Financial - Precision Protection';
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
                    background: 'linear-gradient(to bottom right, #ffffff, #FAFAFA, #F1F5F9)',
                    width: '100%',
                    height: '100%',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'center',
                    padding: '80px',
                    textAlign: 'center',
                    borderTop: '20px solid #22A559',
                }}
            >
                <div
                    style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        marginBottom: '40px',
                        padding: '20px',
                    }}
                >
                    {/* Satori evaluates absolute URLs at runtime seamlessly */}
                    <img
                        src="https://metacoastfinancial.com/mcf_logo_final_transparent.png"
                        alt="Meta Coast Financial"
                        style={{ height: '140px', objectFit: 'contain' }}
                    />
                </div>

                <div
                    style={{
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        fontSize: 76,
                        fontFamily: 'sans-serif',
                        color: '#0F2A44',
                        fontWeight: 900,
                        lineHeight: 1.1,
                        marginBottom: '24px',
                        letterSpacing: '-0.04em',
                    }}
                >
                    <span>Precision Protection.</span>
                </div>

                <p
                    style={{
                        fontSize: 36,
                        fontFamily: 'sans-serif',
                        color: 'rgba(15, 42, 68, 0.7)',
                        margin: 0,
                        maxWidth: '900px',
                        lineHeight: 1.4,
                        fontWeight: 500,
                    }}
                >
                    A life insurance brokerage built around inbound client flow, policy review, and precision coverage placement.
                </p>

                <div style={{
                    position: 'absolute',
                    bottom: 40,
                    color: '#22A559',
                    fontSize: 28,
                    fontWeight: 700,
                    letterSpacing: '0.05em',
                }}>
                    METACOASTFINANCIAL.COM
                </div>
            </div>
        ),
        {
            ...size,
        }
    );
}
