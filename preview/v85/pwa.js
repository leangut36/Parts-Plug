(()=>{
 let pending;
 const button=document.getElementById('appDownload');
 const standalone=()=>matchMedia('(display-mode: standalone)').matches||navigator.standalone===true;
 const ios=()=>/iPhone|iPad|iPod/.test(navigator.userAgent)||navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1;
 if(button){
  button.hidden=standalone();
  window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();pending=e});
  window.addEventListener('appinstalled',()=>{pending=null;button.hidden=true});
  button.addEventListener('click',async()=>{
   if(standalone()){button.hidden=true;return;}
   if(pending&&!ios()){
    const p=pending;pending=null;
    try{await p.prompt();const choice=await p.userChoice;if(choice.outcome==='accepted')return;}catch{}
   }
   const dialog=document.getElementById('appInstallDialog');
   const status=document.getElementById('installStatus');
   if(status)status.textContent=ios()?'In Safari, tap Share, then Add to Home Screen.':'Open your browser menu and select Install app or Add to Home screen. Store release is not yet available.';
   if(dialog&&!dialog.open)dialog.showModal();
  });
 }
 if('serviceWorker'in navigator)window.addEventListener('load',()=>navigator.serviceWorker.register('./sw.js').catch(e=>console.warn('Offline setup failed',e)));
})();
