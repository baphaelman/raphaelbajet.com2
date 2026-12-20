import { React, useState, useEffect } from 'react';

import SimplePortfolioCard from '../components/SimplePortfolioCard.jsx';
import SlopRupture from '../components/SlopRupture.jsx';
import portfolioText from '/public/portfolioText.js';

// opened straight into the Slop Zone (/slop, a room's address, or the old /#slop-zone), the page under it is on
// Projects, where the rupture is: leaving the zone seals it back up there
const startsInZone = () => /^\/slop(\/|$)/.test(window.location.pathname) || window.location.hash === '#slop-zone';

function Home() {
    // looks bad but needed for projects to open in the same tab
    const [marginTop, setMarginTop] = useState(() => {
        if (startsInZone()) return -200;
        const saved = localStorage.getItem('marginTop');
        return saved !== null ? parseInt(saved, 10) : 0;
    });
    const [marginLeft, setMarginLeft] = useState(() => {
        if (startsInZone()) return 0;
        const saved = localStorage.getItem('marginLeft');
        return saved !== null ? parseInt(saved, 10) : 0;
    });
    const [textMarginLeft, setTextMarginLeft] = useState(() => {
        if (startsInZone()) return -80;
        const saved = localStorage.getItem('textMarginLeft');
        return saved !== null ? parseInt(saved, 10) : 0;
    });
    const firstTextMarginLeft = textMarginLeft * (3 / 4);
    const secondTextMarginLeft = -1 * textMarginLeft;
    const thirdTextMarginLeft = textMarginLeft;

    // save where you are on the page
    useEffect(() => {
        console.log('Margins updated:', marginTop, marginLeft, textMarginLeft);
        localStorage.setItem('marginTop', marginTop);
        localStorage.setItem('marginLeft', marginLeft);
        localStorage.setItem('textMarginLeft', textMarginLeft);
    }, [marginTop, marginLeft, textMarginLeft]);


    function handleScroll(x, y) {
        if (x === 'down') {
            setMarginTop((prev) => prev - 100);
        } else if (x === 'up') {
            setMarginTop((prev) => prev + 100);
        } else if (x === 'left') {
            setMarginLeft((prev) => prev + 100);
        } else if (x === 'right') {
            setMarginLeft((prev) => prev - 100);
        }

        if (y === 'down') {
            setTextMarginLeft((prev) => prev + 80);
        } else if (y === 'up') {
            setTextMarginLeft((prev) => prev - 80);
        }
    }

    const pageStyle = {
        marginTop: `${marginTop}vh`,
        marginLeft: `${marginLeft}vw`,
        transition: 'all 1.5s ease',
    };

    const eventNumbers = ['down', 'up', 'left', 'right'];

    const [lastPageButton, setLastPageButton] = useState(null);

    const pageButtons = document.getElementsByClassName('page-button');
    Array.from(pageButtons).forEach((button) => {
        button.addEventListener('mouseenter', () => handleMouseEnter(button), {
            once: true,
        });
    });

    function handleMouseEnter(button) {
        if (lastPageButton !== null) {
            lastPageButton.classList.remove('expanded');
        }
        button.classList.add('expanded');
        setLastPageButton(button);
    }

    const nameStyle = {
        fontSize: '10vw',
        margin: '0',
        whiteSpace: 'nowrap',
    };

    const div1Style = {
        margin: '0',
        fontWeight: '300',
        background: 'var(--bg)',
        width: '100vw',
        height: '100vh',
        display: 'flex',
        flexDirection: 'column',
    };

    const div2Style = {
        margin: '0',

        background: 'var(--bg)',
        width: '100vw',
        height: '100vh',

        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
    };

    // holds the projects page and the rupture, which stays put while the projects scroll
    const projectsWrapperStyle = {
        position: 'relative',
        width: '100vw',
        height: '100vh',
    };

    const projectsStyle = {
        width: '100vw',
        height: '100vh',
        display: 'flex',
        flexDirection: 'column',
    };

    const meStyle = {
        height: '100vh',
        width: '100vw',
        background: 'var(--bg)',
        transform: 'translate(100vw, -200vh)',
    };

    const artPageStyle = {
        height: '100vh',
        width: '100vw',
        background: 'var(--bg)',
        transform: 'translate(-100vw, -300vh)',
        displau: 'flex',
        flexDirection: 'column',
    };

    const buttonDivStyle = {
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'center',
        alignItems: 'center',
        flex: '1',
        position: 'absolute',
        zIndex: '100',
    };

    /* the 'left' button in art, not the button that says art */
    const artButtonStyle = {
        position: 'absolute',
        bottom: '50vh',
        left: '66vw',
        transform: 'translate(-50%, 50%)',
    };

    const projectsButtonStyle = {
        position: 'absolute',
        top: '1.5vh',
        right: '4vw',
    };

    const projectsTitleStyle = {
        fontSize: '4vw',
        marginLeft: '12vw',
    }

    const aboutMeButtonStyle = {
        position: 'absolute',
        bottom: '50vh',
        left: '33vw',
        transform: 'translate(-50%, 50%)',
    }
    const portfolioStyle = {
        display: 'flex',
        flexDirection: 'column',
        margin: '2vw',
        marginTop: '22vh',
        marginRight: 'max(22vw, 180px)', // room for the rupture
    }

    const portfolioTitleStyle = {
        width: '100vw',
        display: 'flex',
        justifyContent: 'center',
        ailgnItems: 'center',
        flexDirection: 'row',
        background: 'var(--lightbg)',
        color: 'white',
        height: '20vh',
        borderBottom: '5px solid var(--lightestblue)',
        position: 'fixed',
    }

    return (
        <div style={pageStyle}>
            <link rel="preconnect" href="https://fonts.googleapis.com" />
            <link rel="preconnect" href="https://fonts.gstatic.com" />
            <link
                href="https://fonts.googleapis.com/css2?family=Nunito:wght@200&display=swap"
                rel="stylesheet"
            />

            <div style={div1Style} id="div1">
                <div>
                    <h1
                        style={{
                            ...nameStyle,
                            paddingLeft: '30vw',
                            marginLeft: firstTextMarginLeft + 'vw',
                            transition: 'all 1.5s ease',
                        }}
                        className="name-1 name"
                    >
                        Hi! My name is
                    </h1>
                    <h1
                        style={{
                            ...nameStyle,
                            paddingLeft: '5vw',
                            marginLeft: secondTextMarginLeft + 'vw',
                            transition: 'all 1.5s ease',
                        }}
                        className="name-2 name"
                    >
                        Raphaël Bajet.
                    </h1>
                    <h1
                        style={{
                            ...nameStyle,
                            paddingLeft: '15vw',
                            marginTop: '1vw',
                            marginLeft: thirdTextMarginLeft + 'vw',
                            transition: 'all 1.5s ease',
                        }}
                        className="name-3 name"
                    >
                        Call me Raphaël.
                    </h1>
                </div>
                <div style={{...buttonDivStyle, position: 'static'}}>
                    <button
                        className="circle-button"
                        onClick={() =>
                            handleScroll(eventNumbers[0], eventNumbers[1])
                        }
                        data-number="1"
                    >
                        <img
                            src="/downArrow.png"
                            className="button-image"
                            alt="Scroll Down"
                        />
                    </button>
                </div>
            </div>
            <div style={div2Style} id="div2" className="page">
                <div className="profile-picture-div">
                    <img
                        src="/suitPicture.png"
                        alt="Raphaël Bajet"
                        className="profile-picture"
                    />
                </div>
                <button
                    id="dogs-button"
                    className="page-button expanded"
                    onClick={() => handleScroll(eventNumbers[3], '')}
                    data-string="dogs"
                >
                    <h2 id="dogs-button-text">Me</h2>
                    <img
                        src="/downArrow.png"
                        alt="Scroll Right"
                        id="dogs-button-arrow"
                    />
                </button>
                <button
                    id="art-button"
                    className="page-button"
                    onClick={() => handleScroll(eventNumbers[2], '')}
                    style={{
                        borderBottom: '0.5vw solid var(--lightestblue)',
                        borderTop: '0.5vw solid var(--lightestblue)',
                    }}
                    data-string="art"
                >
                    <img
                        src="/downArrow.png"
                        alt="Scroll Right"
                        id="art-button-arrow"
                    />
                    <h2 id="art-button-text">Art</h2>
                </button>
                <button
                    id="aboutme-button"
                    className="page-button"
                    onClick={() => handleScroll(eventNumbers[0], '')}
                    data-number="2"
                >
                    <h2 id="aboutme-button-text">Projects</h2>
                    <img
                        src="/downArrow.png"
                        alt="Scroll Right"
                        id="aboutme-button-arrow"
                    />
                </button>
                <div style={{...buttonDivStyle, marginTop: "4vh"}} className="up-button-div">
                    <button
                        className="up-button circle-button"
                        onClick={() =>
                            handleScroll(eventNumbers[1], eventNumbers[0])
                        }
                        data-number="0"
                    >
                        <img
                            src="/downArrow.png"
                            className="button-image"
                            alt="Scroll Up"
                            style={{ pointerEvents: 'none' }}
                        />
                    </button>
                </div>
            </div>
            <div style={projectsWrapperStyle}>
            <div style={projectsStyle} className="page projects"> {/* hererererererererererererere PROJECTSPROJECTSPROJECTS */}
                <div style={portfolioTitleStyle}>
                    <h2 style={projectsTitleStyle}>Projects</h2>
                    <div style={buttonDivStyle}>
                        <button
                            className="up-button circle-button"
                            onClick={() => handleScroll(eventNumbers[1], '')}
                            style={projectsButtonStyle}
                        >
                            <img
                                src="/downArrow.png"
                                className="button-image"
                                alt="Scroll Up"
                                style={{ pointerEvents: 'none' }}
                            />
                        </button>
                    </div>
                </div>
                <div style={portfolioStyle}>
                    {portfolioText.map((o) => (
                        <SimplePortfolioCard key={o.id} header={o.header} description={o.description} href={o.href} target={o.target}/>
                    ))}
                </div>
                
            </div>
            <SlopRupture />
            </div>
            <div className="page" style={meStyle}> {/* hererererererererererererere MEMEMEMEMEMEMEMEMEMEMEMEME */}
                <div className="img-triple">
                    <button>
                        <img src="/aboutme/mosaic.jpg" alt="About Me" />
                        <div className="image-text">
                            <h1>Mosaic Session</h1>
                            <p>I like going to my local climbing gym, Mosaic Boulders</p>
                        </div>
                    </button>
                    <button>
                        <img src="/aboutme/heel_hook.jpg" alt="About Me" />
                        <div className="image-text">
                            <h1>Benchmark</h1>
                            <p>When I can, I go to Benchmark, a bit further away than Mosaic</p>
                        </div>
                    </button>
                    <button>
                        <img src="/aboutme/v3.jpg" alt="About Me" />
                        <div className="image-text">
                            <h1>First V3</h1>
                            <p>After a few sessions, I finally got my first V3!</p>
                        </div>
                    </button>
                </div>
                <div className="img-triple">
                    <button>
                        <img src="/aboutme/norcal.jpg" alt="About Me" />
                        <div className="image-text">
                            <h1>Norcal Nature</h1>
                            <p>Murrelet State Wilderness, during a road trip in June 2023</p>
                        </div>
                    </button>
                    <button>
                        <img src="/aboutme/henry_cowell.jpg" alt="About Me" />
                        <div className="image-text">
                            <h1>Henry Cowell's Garden of Eden</h1>
                            <p>Even on the go, I like to keep my style sharp</p>
                        </div>
                    </button>
                    <button>
                        <img src="/aboutme/sunol.jpg" alt="About Me" />
                        <div className="image-text">
                            <h1>Sunol Regional Wilderness</h1>
                            <p>One of my favorite places to hike in the East Bay</p>
                        </div>
                    </button>
                </div>
                <div style={buttonDivStyle}>
                    <button
                        className="left-button circle-button"
                        onClick={() => handleScroll(eventNumbers[2], '')}
                        data-number="0"
                        style={aboutMeButtonStyle}
                    >
                        <img
                            src="/downArrow.png"
                            className="button-image"
                            alt="Scroll Up"
                            style={{ pointerEvents: 'none' }}
                        />
                    </button>
                </div>
            </div>
            <div id="art-page" className="page" style={artPageStyle}>
                <div className="img-triple">
                    <button>
                        <img src="/art/art_drop.jpg" alt="Art" id="art-1" />
                        <div className="image-text">
                            <h1>Drop</h1>
                            <p>Hours of lokdown well spent</p>
                        </div>
                    </button>
                    <button>
                        <img src="/art/art_man.jpg" alt="Art" id="art-2" />
                        <div className="image-text">
                            <h1>Guy</h1>
                            <p>My favorite drawing</p>
                        </div>
                    </button>
                    <button>
                        <img src="/art/art_swirl.jpg" alt="Art" id="art-3" />
                        <div className="image-text">
                            <h1>Twirly</h1>
                            <p>Took hours, but I like the feeling it gives me</p>
                        </div>
                    </button>
                </div>
                <div className="img-triple">
                    <button>
                        <img src="/art/art_blue1.jpg" alt="Art" id="art-4" />
                        <div className="image-text">
                            <h1>Pierre #1</h1>
                            <p>First in my series to Pierre</p>
                        </div>
                    </button>
                    <button>
                        <img src="/art/art_blue2.jpg" alt="Art" id="art-5" />
                        <div className="image-text">
                            <h1>Pierre #2</h1>
                            <p>Second in my series to Pierre</p>
                        </div>
                    </button>
                    <button>
                        <img src="/art/art_blue3.jpg" alt="Art" id="art-6" />
                        <div className="image-text">
                            <h1>Pierre #3</h1>
                            <p>Final piece in my series to Pierre</p>
                        </div>
                    </button>
                </div>
                <div style={buttonDivStyle} className="right-button-div">
                    <button
                        className="right-button circle-button"
                        onClick={() => handleScroll(eventNumbers[3], '')}
                        data-number="0"
                        style={artButtonStyle}
                    >
                        <img
                            src="/downArrow.png"
                            className="button-image"
                            alt="Scroll Right"
                            style={{ pointerEvents: 'none' }}
                        />
                    </button>
                </div>
            </div>
        </div>
    );
}

export default Home;
