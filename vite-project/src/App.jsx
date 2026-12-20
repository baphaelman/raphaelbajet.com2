import React from 'react';
import Home from './Home.jsx'
import './App.css';
import { BrowserRouter as Router, Routes, Route } from "react-router-dom";
import articles from '/public/articles.js';
import filePages from '/public/filePages.js';
import Article from '../components/Article.jsx';
import FilePage from '../components/FilePage.jsx';

function App() {
    return (
        <Router>
			<Routes>
				{/* the Slop Zone opens over the home page, at /slop and each of its rooms (/slop/<room>): one Home for all
				    of them, so moving in and out of the zone keeps the page under it as it was */}
				<Route path="/" element={<Home />}>
					<Route path="slop/*" element={null} />
				</Route>
                {articles.map((article) => (
                    <Route
                        key={article.key}
                        path={article.path}
                        element={<article.component article={article} />}
                    />
                ))}
                {filePages.map((file) => (
                    <Route key={file.id} path={file.path} element={<FilePage file={file} />} />
                ))}
			</Routes>
		</Router>
    );
}

export default App;
