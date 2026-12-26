import Slice from '/Slice/Slice.js';

// Load IBM Plex Sans & Mono asynchronously so Google Fonts never block FCP/LCP
// while keeping strict CSP compliance (no inline scripts or event handlers).
const fontLink = document.createElement('link');
fontLink.rel = 'stylesheet';
fontLink.href = 'https://fonts.googleapis.com/css2?family=IBM+Plex+Mono:wght@400;500&family=IBM+Plex+Sans:ital,wght@0,400;0,500;0,600;0,700;1,400&display=swap';
document.head.appendChild(fontLink);


/*
slice.router.beforeEach(async (to, from, next) => {
  
   if(to.metadata.private){
      const isAuthenticated = await //fetchlogic for validation
      if(!isAuthenticated){
         return next({ path: '/login' });
      }
      return next();
   }
   
   return next();
});


If any beforeEach or afterEach is defined, start the router after defining them

await slice.router.start();

*/
