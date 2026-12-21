"use strict";

const iconInput=document.getElementById("icon-url");
const bannerInput=document.getElementById("banner-url");
const iconPreview=document.getElementById("icon-preview");
const bannerPreview=document.getElementById("banner-preview");
const saveButton=document.getElementById("save");
const status=document.getElementById("status");
let authorized=false;

function validImageUrl(value){
    if(!value)return true;
    try{return new URL(value).protocol==="https:";}
    catch(_){return false;}
}

function preview(input,container,fallback){
    container.replaceChildren();
    const value=input.value.trim();
    if(!value||!validImageUrl(value)){container.textContent=fallback;return;}
    const image=document.createElement("img");
    image.src=value;
    image.alt="";
    image.referrerPolicy="no-referrer";
    image.addEventListener("error",()=>{container.textContent="Image could not be loaded";},{once:true});
    container.appendChild(image);
}

iconInput.addEventListener("input",()=>preview(iconInput,iconPreview,"C"));
bannerInput.addEventListener("input",()=>preview(bannerInput,bannerPreview,"Banner preview"));

function loadSavedConfiguration(){
    const segment=window.Twitch?.ext?.configuration?.broadcaster;
    if(!segment?.content)return;
    try{
        const saved=JSON.parse(segment.content);
        iconInput.value=typeof saved.iconUrl==="string"?saved.iconUrl:"";
        bannerInput.value=typeof saved.bannerUrl==="string"?saved.bannerUrl:"";
        preview(iconInput,iconPreview,"C");
        preview(bannerInput,bannerPreview,"Banner preview");
        status.textContent="Your saved branding is loaded.";
        status.classList.remove("error");
    }catch(_){
        status.textContent="Saved settings could not be read. Enter new URLs and save.";
        status.classList.add("error");
    }
}

if(window.Twitch?.ext){
    window.Twitch.ext.onAuthorized(()=>{
        authorized=true;
        saveButton.disabled=false;
        status.textContent="Connected. Your branding is ready to edit.";
    });
    window.Twitch.ext.configuration?.onChanged(loadSavedConfiguration);
}else{
    status.textContent="Twitch Extension helper did not load.";
    status.classList.add("error");
}

saveButton.addEventListener("click",()=>{
    const iconUrl=iconInput.value.trim();
    const bannerUrl=bannerInput.value.trim();
    if(!authorized||!window.Twitch?.ext?.configuration?.set){
        status.textContent="Not connected to Twitch yet. Please wait and try again.";
        status.classList.add("error");
        return;
    }
    if(!validImageUrl(iconUrl)||!validImageUrl(bannerUrl)){
        status.textContent="Use valid HTTPS image URLs, or leave the field blank.";
        status.classList.add("error");
        return;
    }
    const config=JSON.stringify({iconUrl,bannerUrl});
    if(new TextEncoder().encode(config).length>4500){
        status.textContent="Those URLs are too long. Please use shorter image links.";
        status.classList.add("error");
        return;
    }
    window.Twitch.ext.configuration.set("broadcaster","1",config);
    status.textContent="Branding saved. Reload the Catch Game panel or component to see the changes.";
    status.classList.remove("error");
});
