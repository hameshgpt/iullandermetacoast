const fs = require('fs');
fetch('https://www.metacoastfinancial.com/admin/agencies/11111111-1111-1111-1111-111111111111/contracts', {
    headers: { Cookie: `app_session=${process.argv[2]}` }
}).then(res => res.text()).then(html => {
    const bodyMatch = html.match(/<body[^>]*>(.*?)<\/body>/si);
    if (bodyMatch) {
        console.log(bodyMatch[1].replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '').substring(0, 2000));
    } else {
        console.log('No body found');
    }
});
