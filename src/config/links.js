// Electron apps point at /releases/latest, which always resolves to the newest
// release, so these never need updating when a new version ships.
//
// Anything left null hides its button rather than rendering a dead link.

const gh = (repo) => `https://github.com/Rahul-M01/${repo}`;

// Contact details are set at build time, so nothing private sits in the repo.
// Anything unset is left out of the footer.
export const CONTACT = {
    email: process.env.REACT_APP_EMAIL || null,
    linkedin: process.env.REACT_APP_LINKEDIN_URL || null,
    cv: process.env.REACT_APP_CV_URL || null,
    github: process.env.REACT_APP_GITHUB_URL || 'https://github.com/Rahul-M01',
};

const LINKS = {
    lekhak: {
        repo: gh('lekhak'),
        download: `${gh('lekhak')}/releases/latest`,
    },
    kubera: {
        repo: gh('kubera'),
        download: `${gh('kubera')}/releases/latest`,
    },
    yudhishtra: {
        repo: gh('yudhishtra'),
        download: `${gh('yudhishtra')}/releases/latest`,
    },
    drishti: {
        repo: gh('drishti'),
        download: `${gh('drishti')}/releases/latest`,
    },
    bhima: {
        repo: gh('Bhima-Bot'),
        // Set REACT_APP_DISCORD_INVITE to the OAuth2 URL from the Discord
        // developer portal. Unset means no invite button renders.
        invite: process.env.REACT_APP_DISCORD_INVITE || null,
    },
    drishyam: {
        repo: gh('drishyam'),
        // Only offered when this build has a backend to sign in to.
        open: process.env.REACT_APP_DRISHYAM_API && process.env.REACT_APP_AUTH_URL ? '/drishyam_home' : null,
    },
};

export default LINKS;
