const sharp = require('sharp');
const path = require('path');

sharp('/Users/alexsiegel/.gemini/antigravity/brain/1487e5a8-287f-49af-addb-565c37b03a8d/media__1772919685946.jpg')
    .extract({ left: 64, top: 90, width: 960, height: 720 }) // Crop slightly off-center right to push subjects right
    .resize(1600, 1200, {
        kernel: sharp.kernel.lanczos3
    })
    .webp({ quality: 85, effort: 6 })
    .toFile(path.join(__dirname, 'public/hero-financial-planning.webp'))
    .then(info => {
        console.log('Success!', info);
    })
    .catch(err => console.error(err));
