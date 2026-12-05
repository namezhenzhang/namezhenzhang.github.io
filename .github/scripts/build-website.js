/**
 * Config-Driven Academic Website Template
 * Build Script for GitHub Actions
 * 
 * @version 1.0.0
 * @license MIT
 * @description Generates HTML files from config.json for academic websites
 */

const fs = require('fs');
const path = require('path');

// Configuration and output files
const CONFIG_FILE = path.join(__dirname, '../../config.json');
const INDEX_OUTPUT = path.join(__dirname, '../../index.html');
const PUBLICATIONS_OUTPUT = path.join(__dirname, '../../publications.html');
const CV_OUTPUT = path.join(__dirname, '../../cv.html');

function loadConfig() {
  console.log('Loading configuration from config.json...');

  if (!fs.existsSync(CONFIG_FILE)) {
    throw new Error('config.json file not found!');
  }
  
  try {
    const configContent = fs.readFileSync(CONFIG_FILE, 'utf-8');
    return JSON.parse(configContent);
  } catch (error) {
    throw new Error(`Error parsing config.json: ${error.message}`);
  }
}

function highlightAuthorName(authors, targetName) {
  return authors.map(author => {
    const normalizedAuthor = author.replace(/[\s*†‡§#✉]+$/u, '').trim().toLowerCase();
    const normalizedTarget = targetName.trim().toLowerCase();
    if (normalizedAuthor === normalizedTarget) {
      return `<span class="author-highlight">${author}</span>`;
    }
    return author;
  }).join(', ');
}

function formatPublicationVenue(venueType, venue, isOral = false) {
  let badge;
  if (venueType === 'under-review') {
    badge = `<span class="publication-venue-under-review">${venue}</span>`;
  } else if (venueType === 'preprint') {
    badge = `<span class="publication-venue-preprint">${venue}</span>`;
  } else if (venueType === 'working') {
    badge = `<span class="publication-venue-working">${venue}</span>`;
  } else {
    badge = `<span class="publication-venue">${venue}</span>`;
  }
  
  if (isOral) {
    badge += '<span class="publication-venue-oral">🏆 Oral</span>';
  }
  
  return badge;
}

function formatPublicationLinks(links) {
  if (!links || links.length === 0) return '';
  
  const linkItems = links.map(link => {
    if (link.coming_soon) {
      return `<i class="${link.icon}"></i> <span class="coming-soon">${link.name}</span>`;
    } else {
      return `<i class="${link.icon}"></i> <a href="${link.url}" target="_blank">${link.name}</a>`;
    }
  });
  
  return linkItems.join(' / ');
}

function generateNavigation(personal, activePage) {
  const navLinks = {
    'Bio': 'index.html',
    'Publications': 'publications.html', 
    'Blog': 'blog.html',
    'CV': 'cv.html'
  };
  
  const navItems = Object.entries(navLinks).map(([name, url]) => {
    const isActive = activePage === name ? 'active' : '';
    const target = '';
    return `<a href="${url}" class="nav-link ${isActive}" ${target}>${name}</a>`;
  });
  
  return navItems.join('\n                ');
}

function generateJsonLd(config) {
  const { personal, seo, publications } = config;
  
  if (!seo || !seo.enable_json_ld) {
    return '';
  }
  
  // Person schema
  const personSchema = {
    "@context": "https://schema.org",
    "@type": "Person",
    "name": seo.author.name,
    "alternateName": seo.author.alternate_name,
    "email": seo.author.email,
    "jobTitle": seo.author.job_title,
    "affiliation": {
      "@type": "Organization",
      "name": seo.organization.name,
      "url": seo.organization.url,
      "address": {
        "@type": "PostalAddress",
        "addressCountry": seo.organization.address.addressCountry,
        "addressLocality": seo.organization.address.addressLocality,
        "addressRegion": seo.organization.address.addressRegion
      }
    },
    "url": seo.website_url,
    "sameAs": [
      `https://scholar.google.com/citations?user=${seo.author.google_scholar_id}`,
      `https://github.com/${seo.author.github}`,
      `https://twitter.com/${seo.author.twitter}`,
      seo.website_url,
      seo.github_pages_url
    ].filter(Boolean),
    "knowsAbout": seo.author.research_areas,
    "image": `${seo.website_url}/${personal.profile_image}`
  };
  
  // Website schema
  const websiteSchema = {
    "@context": "https://schema.org",
    "@type": "WebSite",
    "name": seo.website_name,
    "description": seo.website_description,
    "url": seo.website_url,
    "author": {
      "@type": "Person",
      "name": seo.author.name
    },
    "publisher": {
      "@type": "Organization",
      "name": seo.organization.name,
      "url": seo.organization.url
    }
  };
  
  // Collect all publications for Article schema
  const allPublications = [];
  Object.keys(publications).forEach(year => {
    if (year !== 'survey') {
      publications[year].forEach(pub => {
        if (pub.venue_type !== 'preprint' && pub.venue_type !== 'under-review') {
          allPublications.push({
            "@type": "ScholarlyArticle",
            "name": pub.title,
            "author": pub.authors.map(author => ({
              "@type": "Person",
              "name": author
            })),
            "datePublished": `${year}-01-01`,
            "publisher": {
              "@type": "Organization",
              "name": pub.venue
            },
            "url": pub.links?.find(link => link.name === "Paper")?.url || null
          });
        }
      });
    }
  });
  
  // Combine all schemas
  const schemas = [personSchema, websiteSchema, ...allPublications.slice(0, 10)]; // Limit to 10 most recent publications
  
  return `<script type="application/ld+json">
${JSON.stringify(schemas, null, 2)}
</script>`;
}

function generateFooter(config, personal, templateInfo = null) {
  const currentYear = new Date().getFullYear();
  
  // MapMyVisitors widget (optional, configurable via config.json -> analytics.mapmyvisitors)
  const analytics = config.analytics || {};
  const mapmyvisitors = analytics.mapmyvisitors || {};
  const mapmyvisitors_enabled = mapmyvisitors.enabled === true;
  const mapmyvisitors_mode = mapmyvisitors.mode || 'script';
  const mapmyvisitors_d = mapmyvisitors.d || '';
  const mapmyvisitors_cl = mapmyvisitors.cl || 'ffffff';
  const mapmyvisitors_w = mapmyvisitors.w || 'a';
  const mapmyvisitors_site = mapmyvisitors.site || '';

  let mapmyvisitors_html = '';
  if (mapmyvisitors_enabled && mapmyvisitors_d && mapmyvisitors_site) {
      const imageWidget = `<a href="https://mapmyvisitors.com/web/${mapmyvisitors_site}" title="Visit tracker" target="_blank" rel="noopener"><img src="https://mapmyvisitors.com/map.png?d=${mapmyvisitors_d}&cl=${mapmyvisitors_cl}" alt="Visitor map"></a>`;
      if (mapmyvisitors_mode === 'image') {
          mapmyvisitors_html = imageWidget;
      } else {
          mapmyvisitors_html = `<div id="mapmyvisitors-fallback" hidden>${imageWidget}</div><script type="text/javascript" id="mapmyvisitors" src="https://mapmyvisitors.com/map.js?d=${mapmyvisitors_d}&cl=${mapmyvisitors_cl}&w=${mapmyvisitors_w}" onerror="this.hidden=true; document.getElementById('mapmyvisitors-fallback').hidden=false;"></script><noscript>${imageWidget}</noscript>`;
      }
  }

  // Generate template credit if enabled
  const templateCredit = templateInfo && templateInfo.show_template_credit ? `
            <div class="template-credit">
                <p>Built with <a href="${templateInfo.repository}" target="_blank" rel="noopener">${templateInfo.name}</a> by <a href="${templateInfo.repository}" target="_blank" rel="noopener">${templateInfo.author}</a></p>
                ${templateInfo.acknowledgments ? `<p class="template-acknowledgments">${templateInfo.acknowledgments}</p>` : ''}
            </div>` : '';
  
  return `
    <footer class="footer">
        <div class="container">
            <!-- Visitor Map Section -->
            <div class="visitor-map-section">
                <div class="visitor-map-container">
                    <!-- Visitor Map Widget -->
                    <div class="visitor-map">
                        <!-- MapMyVisitors Widget -->
                        ${mapmyvisitors_html}
                    </div>
                </div>
            </div>

            <div class="footer-stats">
                <div class="stats-item">
                    <i class="fas fa-map-marker-alt"></i>
                    Last updated from: <span id="owner-location">Loading...</span>
                </div>
                <div class="stats-item">
                    <i class="fas fa-clock"></i>
                    Content last updated: <span id="last-updated"></span>
                </div>
            </div>
            ${templateCredit}
            <p>&copy; ${currentYear} ${personal.name}. All rights reserved.</p>
        </div>
    </footer>`;
}

function generateCommonScripts() {
  // Get current build time (when GitHub Actions runs)
  // Use local date to avoid timezone issues
  const now = new Date();
  const buildTime = now.getFullYear() + '-' + 
                   String(now.getMonth() + 1).padStart(2, '0') + '-' + 
                   String(now.getDate()).padStart(2, '0');
  
  return `
    <script>
        // Get website owner's location during build (not visitor's location)
        async function getOwnerLocation() {
            try {
                // Try primary API first
                let response = await fetch('https://ipapi.co/json/');
                let data = await response.json();
                
                if (data.city && data.country_name) {
                    const location = \`\${data.city}, \${data.country_name}\`;
                    document.getElementById('owner-location').textContent = location;
                    return;
                }
                
                // If primary API fails, try backup API
                response = await fetch('https://api.ipify.org?format=json');
                const ipData = await response.json();
                
                if (ipData.ip) {
                    // Use a different geolocation service
                    response = await fetch(\`https://ip-api.com/json/\${ipData.ip}\`);
                    data = await response.json();
                    
                    if (data.city && data.country) {
                        const location = \`\${data.city}, \${data.country}\`
                        document.getElementById('owner-location').textContent = location;
                        return;
                    }
                }
                
                // If all APIs fail, show a default message
                document.getElementById('owner-location').textContent = 'Remote Server';
                
            } catch (error) {
                console.log('Location detection failed:', error);
                // For GitHub Actions builds, show a more appropriate message
                document.getElementById('owner-location').textContent = 'GitHub Actions';
            }
        }
        
        // Set last updated time (when GitHub Actions built the site)
        function setLastUpdated() {
            const buildDate = '${buildTime}';
            const date = new Date(buildDate + 'T12:00:00'); // Add noon time to avoid timezone issues
            const formatted = date.toLocaleDateString('en-US', { 
                year: 'numeric', 
                month: 'short', 
                day: 'numeric' 
            });
            document.getElementById('last-updated').textContent = formatted;
        }
        
        // Initialize on page load
        document.addEventListener('DOMContentLoaded', function() {
            getOwnerLocation();
            setLastUpdated();
        });
    </script>`;
}

function generateIndexPage(config) {
  console.log('Generating index.html...');
  
  const { personal, research, news, experience, education, service, publications, _template_info } = config;
  
  // Get selected publications (featured first, then recent)
  const selectedPubs = [];
  const sortedYears = Object.keys(publications).filter(year => year !== 'survey').sort().reverse();
  
  // Collect all publications
  const allPubs = [];
  for (const year of sortedYears) {
    allPubs.push(...publications[year]);
  }
  
  // Get max featured publications from config (default to 5 if not specified)
  const maxFeatured = research.max_featured_publications || 5;
  
  // First, add featured publications
  const featuredPubs = allPubs.filter(pub => pub.featured === true);
  selectedPubs.push(...featuredPubs.slice(0, maxFeatured));
  
  // If we need more, add recent publications (non-featured)
  if (selectedPubs.length < maxFeatured) {
    const recentPubs = allPubs.filter(pub => !pub.featured);
    const needed = maxFeatured - selectedPubs.length;
    selectedPubs.push(...recentPubs.slice(0, needed));
  }
  
  // Generate bio HTML
  const bioHtml = personal.bio.map(para => `<p>${para}</p>`).join('\n                            ');
  
  // Generate social links
  const linksHtml = personal.links.map(link => `
            <a href="${link.url}" class="hero-link" title="${link.name}">
                <i class="${link.icon}"></i> ${link.name}
            </a>`).join('');
  
  // Generate news items
  const newsHtml = news.map(item => `
            <div class="news-item" data-category="${item.category}">
                <span class="news-date">${item.date}</span>
                <span class="news-content">${item.content}</span>
            </div>`).join('');
  
  // Generate selected publications
  const targetName = personal.name;
  const pubsHtml = selectedPubs.map(pub => {
    const venueBadge = formatPublicationVenue(pub.venue_type, pub.venue, pub.is_oral);
    const authorsFormatted = highlightAuthorName(pub.authors, targetName);
    const linksFormatted = formatPublicationLinks(pub.links);
    
    return `
            <div class="publication-item">
                <img src="${pub.image}" alt="${pub.title}" class="publication-image teaser" onerror="this.src='images/default-paper.png'">
                <div class="publication-content">
                    <p class="publication-title">${venueBadge} ${pub.title}</p>
                    <p class="publication-authors">${authorsFormatted}</p>
                    <p class="publication-links">${linksFormatted}</p>
                </div>
            </div>`;
  }).join('');
  
  // Generate publications section
  let publicationsHtmlSection = '';
  if (selectedPubs.length > 0) {
    publicationsHtmlSection = `
        <!-- Selected Publications -->
        <section class="section section-alt">
            <div class="container">
                <h2 class="section-title">Selected Publications</h2>
                <div class="publications-list">
                    ${pubsHtml}
                </div>
                
                <div class="section-footer">
                    <a href="publications.html" class="btn btn-more">View All Publications</a>
                </div>
            </div>
        </section>`;
  }

  // Generate experience items
  const expHtml = experience.map(exp => `
            <div class="experience-item">
                <img src="${exp.logo}" alt="${exp.company}" class="experience-logo">
                <div class="experience-content">
                    <p class="experience-position">${exp.position}</p>
                    <p class="experience-company">${exp.company}</p>
                    <p class="experience-period">${exp.period}</p>
                    <p class="experience-description">${exp.description}</p>
                </div>
            </div>`).join('');
  
  // Generate academic service section
  let serviceHtml = '';
  if (service && service.reviewer && (service.reviewer.conferences || service.reviewer.journals)) {
    const conferencesLine = service.reviewer.conferences ? `
                        <p class="service-description">
                            <strong>Conferences:</strong> ${service.reviewer.conferences}
                        </p>` : '';
    const journalsLine = service.reviewer.journals ? `
                        <p class="service-description">
                            <strong>Journals:</strong> ${service.reviewer.journals}
                        </p>` : '';
    
    serviceHtml = `
        <!-- Academic Service -->
        <section class="section section-alt">
            <div class="container">
                <h2 class="section-title">Academic Service</h2>
                <div class="service-content">
                    <div class="service-summary">
                        <h3 class="service-title">Reviewer</h3>
                        ${conferencesLine}
                        ${journalsLine}
                    </div>
                </div>
            </div>
        </section>`;
  }

  // Generate education items
  const eduHtml = education.map(edu => {
    const details = edu.details ? `<p class="education-details">${edu.details}</p>` : '';
    const logo = edu.logo ? `<img src="${edu.logo}" alt="${edu.institution} logo" class="education-logo">` : '';
    return `
            <div class="education-item">
                <span class="education-period">${edu.period}</span>
                <div class="education-content">
                    ${logo}
                    <div class="education-info">
                        <p class="education-degree">${edu.degree}</p>
                        <p class="education-institution">${edu.institution}</p>
                        ${details}
                    </div>
                </div>
            </div>`;
  }).join('');
  
  return `<!DOCTYPE html>
<!-- 
  Generated by Config-Driven Academic Website Template
  License: MIT
-->
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>${personal.name}${personal.aka ? ` (${personal.aka})` : ''} - Academic Homepage</title>
    
    <!-- SEO Meta Tags -->
    <meta name="description" content="${config.seo?.website_description || `${personal.name} at ${personal.affiliation}`}">
    <meta name="keywords" content="${config.seo?.keywords?.join(', ') || 'academic, research, computer science'}">
    <meta name="author" content="${personal.name}">
    
    <!-- Open Graph Meta Tags -->
    <meta property="og:title" content="${personal.name} - Academic Homepage">
    <meta property="og:description" content="${config.seo?.website_description || `${personal.name} at ${personal.affiliation}`}">
    <meta property="og:type" content="website">
    <meta property="og:url" content="${config.seo?.website_url || '#'}">
    <meta property="og:image" content="${config.seo?.website_url || '#'}/${personal.profile_image}">
    
    <!-- Twitter Card Meta Tags -->
    <meta name="twitter:card" content="summary_large_image">
    <meta name="twitter:title" content="${personal.name} - Academic Homepage">
    <meta name="twitter:description" content="${config.seo?.website_description || `${personal.name} at ${personal.affiliation}`}">
    <meta name="twitter:image" content="${config.seo?.website_url || '#'}/${personal.profile_image}">
    
    <!-- JSON-LD Structured Data -->
    ${generateJsonLd(config)}
    
    <!-- Favicon -->
    <link rel="icon" type="image/png" sizes="32x32" href="favicon-32x32.png">
    <link rel="icon" type="image/png" sizes="16x16" href="favicon-16x16.png">
    <link rel="apple-touch-icon" sizes="180x180" href="apple-touch-icon.png">
    <link rel="shortcut icon" href="favicon.ico">
    
    <link rel="stylesheet" href="styles.css">
    <link rel="preconnect" href="https://fonts.googleapis.com">
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
    <link href="https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700&display=swap" rel="stylesheet">
    <link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.5.2/css/all.min.css">
    <link rel="stylesheet" href="https://cdn.jsdelivr.net/gh/jpswalsh/academicons@1/css/academicons.min.css">
    <script src="script.js" defer></script>
</head>
<body>
    <!-- Navigation -->
    <header class="header">
        <nav class="nav">
            <div class="nav-container">
                ${generateNavigation(personal, 'Bio')}
            </div>
        </nav>
    </header>

    <!-- Main Content -->
    <main class="main">
        <!-- Hero Section -->
        <section class="hero">
            <div class="container">
                <div class="hero-content">
                    <!-- Left: Photo -->
                    <div class="hero-photo">
                        <img src="${personal.profile_image}" alt="${personal.name}" class="profile-image">
                    </div>
                    
                    <!-- Right: Introduction -->
                    <div class="hero-info">
                        <h1 class="hero-title">${personal.name}${personal.aka ? `<span class="aka"> (${personal.aka})</span>` : ''}</h1>
                        <p class="hero-affiliation">${personal.affiliation}</p>
                        
                        <div class="hero-description">
                            ${bioHtml}
                        </div>
                        
                        <div class="hero-links">
                            ${linksHtml}
                        </div>
                    </div>
                </div>
            </div>
        </section>

        <!-- Recent News Section -->
        <section class="section-alt">
            <div class="container">
                <h2 class="section-title">Recent News</h2>
                
                <div class="news-container">
                    <div class="news-list">
                        ${newsHtml}
                    </div>
                </div>
            </div>
        </section>

        ${publicationsHtmlSection}

        <!-- Experience -->
        <section class="section section-alt">
            <div class="container">
                <h2 class="section-title">Experience</h2>
                <div class="experience-list">
                    ${expHtml}
                </div>
            </div>
        </section>

        ${serviceHtml}

        <!-- Education -->
        <section class="section section-alt">
            <div class="container">
                <h2 class="section-title">Education</h2>
                <div class="education-list">
                    ${eduHtml}
                </div>
            </div>
        </section>
    </main>

    ${generateFooter(config, personal, _template_info)}
    
    <script>
        // News filter functionality
        function initNewsFilter() {
            const filterBtns = document.querySelectorAll('.filter-btn');
            const newsItems = document.querySelectorAll('.news-item');
            const categoryIndicators = document.querySelectorAll('.category-indicator');
            
            filterBtns.forEach(btn => {
                btn.addEventListener('click', function() {
                    const filter = this.getAttribute('data-filter');
                    
                    // Update active button
                    filterBtns.forEach(b => b.classList.remove('active'));
                    this.classList.add('active');
                    
                    // Update active category indicator
                    categoryIndicators.forEach(indicator => {
                        indicator.classList.remove('active');
                        if (indicator.getAttribute('data-category') === filter) {
                            indicator.classList.add('active');
                        }
                    });
                    
                    // Filter news items
                    newsItems.forEach(item => {
                        if (filter === 'all' || item.getAttribute('data-category') === filter) {
                            item.style.display = 'block';
                        } else {
                            item.style.display = 'none';
                        }
                    });
                });
            });
        }
        
        // Initialize news filter on page load
        document.addEventListener('DOMContentLoaded', function() {
            initNewsFilter();
        });
    </script>
    
    ${generateCommonScripts()}
</body>
</html>`;
}

function generatePublicationsPage(config) {
  console.log('Generating publications.html...');
  
  const { personal, research, publications, _template_info, _scholar_sync } = config;
  const targetName = personal.name;
  
  // Separate auto-synced and manual publications
  const manualPubs = {};
  const autoSyncedPubs = [];
  
  // Process publications by year, separating auto-synced ones
  const sortedYears = Object.keys(publications).filter(year => year !== 'survey').sort().reverse();
  
  for (const year of sortedYears) {
    const yearPubs = publications[year];
    const manualYearPubs = [];
    
    yearPubs.forEach(pub => {
      if (pub.auto_sync === true) {
        autoSyncedPubs.push(pub);
      } else {
        manualYearPubs.push(pub);
      }
    });
    
    if (manualYearPubs.length > 0) {
      manualPubs[year] = manualYearPubs;
    }
  }
  
  // Generate manual publications by year
  const yearSections = [];
  const manualYears = Object.keys(manualPubs).sort().reverse();
  
  for (const year of manualYears) {
    const yearPubs = manualPubs[year];
    const pubItems = yearPubs.map(pub => {
      const venueBadge = formatPublicationVenue(pub.venue_type, pub.venue, pub.is_oral);
      const authorsFormatted = highlightAuthorName(pub.authors, targetName);
      const linksFormatted = formatPublicationLinks(pub.links);
      
      return `
                <div class="publication-item">
                    <img src="${pub.image}" alt="${pub.title}" class="publication-image teaser" onerror="this.src='images/default-paper.png'">
                    <div class="publication-content">
                        <p class="publication-title">${venueBadge} ${pub.title}</p>
                        <p class="publication-authors">${authorsFormatted}</p>
                        <p class="publication-links">${linksFormatted}</p>
                    </div>
                </div>`;
    }).join('');
    
    yearSections.push(`
            <div class="year-group">
                <h3 class="year-title">${year}</h3>
                <div class="publications-list">
                    ${pubItems}
                </div>
            </div>`);
  }
  
  // Generate survey papers section
  if (publications.survey) {
    const surveyItems = publications.survey.map(pub => {
      const venueBadge = formatPublicationVenue(pub.venue_type, pub.venue);
      const authorsFormatted = highlightAuthorName(pub.authors, targetName);
      const linksFormatted = formatPublicationLinks(pub.links);
      
      return `
                <div class="publication-item">
                    <img src="${pub.image}" alt="${pub.title}" class="publication-image teaser" onerror="this.src='images/default-paper.png'">
                    <div class="publication-content">
                        <p class="publication-title">${venueBadge} ${pub.title}</p>
                        <p class="publication-authors">${authorsFormatted}</p>
                        <p class="publication-links">${linksFormatted}</p>
                    </div>
                </div>`;
    }).join('');
    
    yearSections.push(`
            <div class="year-group">
                <h3 class="year-title">Survey Papers</h3>
                <div class="publications-list">
                    ${surveyItems}
                </div>
            </div>`);
  }
  
  // Generate auto-synced publications section
  if (autoSyncedPubs.length > 0) {
    const autoSyncItems = autoSyncedPubs.map(pub => {
      const venueBadge = formatPublicationVenue(pub.venue_type, pub.venue, pub.is_oral);
      const authorsFormatted = highlightAuthorName(pub.authors, targetName);
      const linksFormatted = formatPublicationLinks(pub.links);
      
      return `
                <div class="publication-item">
                    <img src="${pub.image}" alt="${pub.title}" class="publication-image teaser" onerror="this.src='images/default-paper.png'">
                    <div class="publication-content">
                        <p class="publication-title">${venueBadge} ${pub.title}</p>
                        <p class="publication-authors">${authorsFormatted}</p>
                        <p class="publication-links">${linksFormatted}</p>
                    </div>
                </div>`;
    }).join('');
    
    // Generate Scholar sync info
    let scholarSyncInfo = '';
    if (_scholar_sync && _scholar_sync.last_sync_date) {
      const syncDate = new Date(_scholar_sync.last_sync_date);
      const formattedDate = syncDate.toLocaleDateString('en-US', { 
        year: 'numeric', 
        month: 'short', 
        day: 'numeric' 
      });
      scholarSyncInfo = ` (Last synced: ${formattedDate})`;
    }
    
    yearSections.push(`
            <div class="year-group">
                <h3 class="year-title">Other Publications <span class="auto-sync-note">Auto-updated based on Google Scholar${scholarSyncInfo}</span></h3>
                <div class="publications-list">
                    ${autoSyncItems}
                </div>
            </div>`);
  }
  
  // Generate stats bar
  const statsHtmlBar = research.stats && research.stats.length > 0 ? `
                    <!-- Summary Stats Bar -->
                    <div class="publication-stats-bar">
                        ${research.stats.map(stat => `<span class="stat-item">${stat}</span>`).join(' <span class="stat-divider">•</span> ')}
                    </div>` : '';
  
  return `<!DOCTYPE html>
<!-- 
  Generated by Config-Driven Academic Website Template
  License: MIT
-->
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Publications - ${personal.name}${personal.aka ? ` (${personal.aka})` : ''}</title>
    
    <!-- SEO Meta Tags -->
    <meta name="description" content="Publications by ${personal.name} at ${personal.affiliation}. Research in ${config.seo?.author?.research_areas?.join(', ') || 'computer vision, multimodal AI, machine learning'}">
    <meta name="keywords" content="${config.seo?.keywords?.join(', ') || 'academic, research, computer science'}, publications, papers, research papers">
    <meta name="author" content="${personal.name}">
    
    <!-- Open Graph Meta Tags -->
    <meta property="og:title" content="Publications - ${personal.name}">
    <meta property="og:description" content="Publications by ${personal.name} at ${personal.affiliation}">
    <meta property="og:type" content="website">
    <meta property="og:url" content="${config.seo?.website_url || '#'}/publications.html">
    <meta property="og:image" content="${config.seo?.website_url || '#'}/${personal.profile_image}">
    
    <!-- Twitter Card Meta Tags -->
    <meta name="twitter:card" content="summary_large_image">
    <meta name="twitter:title" content="Publications - ${personal.name}">
    <meta name="twitter:description" content="Publications by ${personal.name} at ${personal.affiliation}">
    <meta name="twitter:image" content="${config.seo?.website_url || '#'}/${personal.profile_image}">
    
    <!-- JSON-LD Structured Data -->
    ${generateJsonLd(config)}
    
    <!-- Favicon -->
    <link rel="icon" type="image/png" sizes="32x32" href="favicon-32x32.png">
    <link rel="icon" type="image/png" sizes="16x16" href="favicon-16x16.png">
    <link rel="apple-touch-icon" sizes="180x180" href="apple-touch-icon.png">
    <link rel="shortcut icon" href="favicon.ico">
    
    <link rel="stylesheet" href="styles.css">
    <link rel="preconnect" href="https://fonts.googleapis.com">
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
    <link href="https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700&display=swap" rel="stylesheet">
    <link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.5.2/css/all.min.css">
    <link rel="stylesheet" href="https://cdn.jsdelivr.net/gh/jpswalsh/academicons@1/css/academicons.min.css">
</head>
<body>
    <!-- Navigation -->
    <header class="header">
        <nav class="nav">
            <div class="nav-container">
                ${generateNavigation(personal, 'Publications')}
            </div>
        </nav>
    </header>

    <!-- Main Content -->
    <main class="main">
        <!-- Page Header -->
        <section class="page-header">
            <div class="container">
                <div class="page-header-content">
                    <h1 class="page-title-left">Publications</h1>
                    <div class="research-intro">
                        <p>${research.description}</p>
                    </div>
                    
                    ${statsHtmlBar}
                </div>
            </div>
        </section>

        <!-- Publications -->
        <section class="section">
            <div class="container">
                ${yearSections.join('')}
            </div>
        </section>
    </main>

    ${generateFooter(config, personal, _template_info)}
    
    ${generateCommonScripts()}
</body>
</html>`;
}

function generateCVPage(config) {
  const { personal } = config;
  const pdf = personal.cv_link;
  const base = config.seo?.website_url || '#';
  return `<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>CV - ${personal.name}${personal.aka ? ` (${personal.aka})` : ''}</title>
    <meta name="description" content="CV of ${personal.name} at ${personal.affiliation}">
    <meta name="author" content="${personal.name}">
    <meta property="og:title" content="CV - ${personal.name}">
    <meta property="og:url" content="${base}/cv.html">
    <meta property="og:image" content="${base}/${personal.profile_image}">
    <link rel="icon" type="image/png" sizes="32x32" href="favicon-32x32.png">
    <link rel="icon" type="image/png" sizes="16x16" href="favicon-16x16.png">
    <link rel="apple-touch-icon" sizes="180x180" href="apple-touch-icon.png">
    <link rel="shortcut icon" href="favicon.ico">
    <link rel="stylesheet" href="styles.css">
    <link rel="preconnect" href="https://fonts.googleapis.com">
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
    <link href="https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700&display=swap" rel="stylesheet">
    <link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.5.2/css/all.min.css">
    <style>
        .cv-toolbar { display:flex; align-items:center; justify-content:space-between; gap:12px; flex-wrap:wrap; margin:0 0 16px; }
        .cv-section { padding-top:24px !important; }
        .cv-actions { display:flex; gap:10px; flex-wrap:wrap; }
        .cv-btn { display:inline-flex; align-items:center; gap:8px; padding:9px 18px; border-radius:8px; font-weight:600; font-size:15px; text-decoration:none; border:1px solid #2563eb; transition:opacity .15s; }
        .cv-btn:hover { opacity:.85; }
        .cv-btn.primary { background:#2563eb; color:#fff; }
        .cv-btn.secondary { background:transparent; color:#2563eb; }
        .cv-viewer { width:100%; height:calc(100vh - 200px); min-height:600px; border:1px solid var(--color-border, #e5e7eb); border-radius:8px; background:#f5f5f5; display:block; }
        .cv-fallback { padding:24px; text-align:center; }
    </style>
</head>
<body>
    <header class="header">
        <nav class="nav">
            <div class="nav-container">
                ${generateNavigation(personal, 'CV')}
            </div>
        </nav>
    </header>
    <main class="main">
        <section class="section cv-section">
            <div class="container">
                <div class="cv-toolbar">
                    <div class="cv-actions">
                        <a class="cv-btn primary" href="${pdf}" download="${personal.name.replace(/\s+/g, '_')}_CV.pdf"><i class="fas fa-download"></i> Download PDF</a>
                        <a class="cv-btn secondary" href="${pdf}" target="_blank" rel="noopener"><i class="fas fa-up-right-from-square"></i> Open in new tab</a>
                    </div>
                </div>
                <object class="cv-viewer" data="${pdf}#navpanes=0&view=FitH" type="application/pdf">
                    <iframe class="cv-viewer" src="${pdf}#navpanes=0&view=FitH" title="CV"></iframe>
                </object>
            </div>
        </section>
    </main>
    ${generateFooter(config, personal, config._template_info || null)}
    ${generateCommonScripts()}
</body>
</html>`;
}

function buildWebsite() {
  console.log('🚀 Building website from config.json...');
  
  try {
    // Load configuration
    const config = loadConfig();
    console.log('✓ Configuration loaded successfully');
    
    // Generate HTML files
    const indexHtml = generateIndexPage(config);
    fs.writeFileSync(INDEX_OUTPUT, indexHtml);
    console.log('✓ index.html generated successfully');
    
    const publicationsHtml = generatePublicationsPage(config);
    fs.writeFileSync(PUBLICATIONS_OUTPUT, publicationsHtml);
    console.log('✓ publications.html generated successfully');

    fs.writeFileSync(CV_OUTPUT, generateCVPage(config));
    console.log('✓ cv.html generated successfully');
    
    console.log('\n🎉 Website generation completed!');
    console.log('\n💡 Files updated:');
    console.log('   - index.html');
    console.log('   - publications.html');
    
  } catch (error) {
    console.error('❌ Error:', error.message);
    process.exit(1);
  }
}

// Run the build
buildWebsite(); 
