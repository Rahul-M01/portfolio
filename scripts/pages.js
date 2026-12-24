// Runs after `npm run build`. GitHub Pages serves drishti.html at /drishti, so
// a copy of index.html per project gives each shared link its own title and
// description, and stops deep links from going through the 404 redirect.
const fs = require('fs');
const path = require('path');

const build = path.resolve(process.env.BUILD_PATH || 'build');
const html = fs.readFileSync(path.join(build, 'index.html'), 'utf8');
const source = fs.readFileSync(path.join(__dirname, '../src/content/portfolio.js'), 'utf8');
const site = require('../package.json').homepage.replace(/\/$/, '');
const escape = text => text.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');

const project = /title: '([^']+)',\s*tag: '([^']+)',\s*desc:\s*"([^"]+)",\s*href: '\/([\w-]+)'/g;
let count = 0;
for (const [, title, tag, desc, slug] of source.matchAll(project)) {
    const values = { title: `${title} · ${tag} by Rahul Mahajan`, description: desc, url: `${site}/${slug}` };
    let page = html.replace(/<title>.*?<\/title>/, () => `<title>${escape(values.title)}</title>`);
    for (const [name, value] of Object.entries(values)) {
        const tags = new RegExp(`(<meta (?:name|property)="(?:og:|twitter:)?${name}" content=")[^"]*`, 'g');
        page = page.replace(tags, (_, start) => start + escape(value));
    }
    page = page.replace(/(<link rel="canonical" href=")[^"]*/, (_, start) => start + values.url);
    fs.writeFileSync(path.join(build, slug + '.html'), page);
    count++;
}
if (!count) throw new Error('No projects found in src/content/portfolio.js');
console.log(`Wrote ${count} project pages.`);
