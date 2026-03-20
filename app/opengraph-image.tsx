import { ImageResponse } from 'next/og';

// Route segment config
export const runtime = 'edge';

// Image metadata
export const alt = 'Meta Coast Financial - Life Insurance Brokerage';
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
                    background: 'linear-gradient(to bottom right, #041325, #072447, #03162B)',
                    width: '100%',
                    height: '100%',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'flex-start',
                    justifyContent: 'center',
                    padding: '100px',
                    fontFamily: 'sans-serif',
                }}
            >
                {/* Watermark Logo */}
                <div style={{
                    position: 'absolute',
                    right: '-15%',
                    top: '-10%',
                    display: 'flex',
                    opacity: 0.07,
                }}>
                    <img
                        src="https://metacoastfinancial.com/mcf_logo_final_transparent.png"
                        style={{ width: '800px', height: '800px', objectFit: 'contain' }}
                    />
                </div>

                {/* Eyebrow */}
                <div
                    style={{
                        display: 'flex',
                        alignItems: 'center',
                        marginBottom: '40px',
                        padding: '12px 24px',
                        background: 'rgba(255, 255, 255, 0.05)',
                        border: '1px solid rgba(255, 255, 255, 0.12)',
                        borderRadius: '100px',
                    }}
                >
                    <div style={{ width: '12px', height: '12px', borderRadius: '6px', background: '#22A559', marginRight: '16px', boxShadow: '0 0 20px rgba(34,165,89,0.8)' }} />
                    <span style={{ color: 'rgba(255, 255, 255, 0.78)', fontSize: 20, fontWeight: 600, letterSpacing: '0.25em', textTransform: 'uppercase' }}>
                        META COAST FINANCIAL
                    </span>
                </div>

                {/* Headline */}
                <div
                    style={{
                        display: 'flex',
                        flexDirection: 'column',
                        fontSize: 84,
                        fontWeight: 700,
                        lineHeight: 1.05,
                        letterSpacing: '-0.04em',
                        marginBottom: '32px',
                    }}
                >
                    <span style={{ color: '#ffffff' }}>Life Insurance Brokerage.</span>
                    <span style={{ color: '#22A559', marginTop: '4px' }}>Built for Producers.</span>
                </div>

                {/* Supporting Copy */}
                <p
                    style={{
                        fontSize: 34,
                        color: 'rgba(255, 255, 255, 0.78)',
                        margin: 0,
                        maxWidth: '900px',
                        lineHeight: 1.5,
                        fontWeight: 400,
                    }}
                >
                    We connect high-intent clients with licensed agents through a fully inbound system, delivering structured solutions and precise placement.
                </p>

                {/* Bottom URL */}
                <div style={{
                    position: 'absolute',
                    bottom: 50,
                    left: 100,
                    color: 'rgba(255, 255, 255, 0.4)',
                    fontSize: 24,
                    fontWeight: 600,
                    letterSpacing: '0.1em',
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
