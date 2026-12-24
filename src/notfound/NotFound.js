import React, { useEffect } from 'react';
import { Link } from 'react-router-dom';
import SolarScene from '../common/SolarScene';
import Footer from '../footer/Footer';
import './not-found.css';

export default function NotFound() {
    useEffect(() => { document.title = 'Page not found · Rahul Mahajan'; }, []);
    return <div className="site-page lost">
        <main tabIndex={-1} id="main-content">
            <div className="lost-message shell">
                <p className="lost-code">404</p>
                <h1>Page not found</h1>
                <p>There's nothing at this address.</p>
                <div className="lost-actions">
                    <Link className="button button-primary" to="/">Go to the home page</Link>
                    <Link className="text-link" to="/#work">See my projects <span aria-hidden="true">→</span></Link>
                </div>
            </div>
            <SolarScene horizon />
        </main>
        <Footer compact />
    </div>;
}
