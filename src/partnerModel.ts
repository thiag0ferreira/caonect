export const PARTNER_CATEGORIES=[
 {id:'veterinaria',label:'Clínicas veterinárias',icon:'🩺'},
 {id:'banho_tosa',label:'Banho e tosa',icon:'🛁'},
 {id:'pet_shop',label:'Pet shops',icon:'🛍️'},
 {id:'adestramento',label:'Adestramento',icon:'🐾'},
 {id:'hospedagem',label:'Hospedagem e creche',icon:'🏡'},
 {id:'pet_sitter',label:'Pet sitter e passeios',icon:'🦮'},
 {id:'fotografia',label:'Fotografia pet',icon:'📸'},
 {id:'outros',label:'Outros serviços',icon:'✨'}
] as const
export type PartnerCategory=typeof PARTNER_CATEGORIES[number]['id']
export type Partner={
 id:string;name:string;category:PartnerCategory;city:string;district:string;address:string;
 description:string;whatsapp:string;website:string;instagram:string;image_url:string;created_at:string;
 is_active?:boolean;updated_at?:string
}
export type PartnerApplication={
 id:string;business_name:string;category:PartnerCategory;city:string;district:string;
 address:string;contact_name:string;contact_email:string;contact_whatsapp:string;
 business_cnpj:string;description:string;instagram:string;website:string;
 status:'pending'|'approved'|'rejected';admin_note:string;reviewed_at:string|null;
 partner_id:string|null;created_at:string
}
export type PartnerForm={
 business_name:string;category:PartnerCategory;city:string;district:string;
 address:string;contact_name:string;contact_email:string;contact_whatsapp:string;
 business_cnpj:string;description:string;website:string;instagram:string;website_confirm:string;
 agreed_to_processing:boolean
}
export const emptyApplication:PartnerForm={
 business_name:'',category:'pet_shop',city:'Brasília',district:'',address:'',contact_name:'',
 contact_email:'',contact_whatsapp:'',business_cnpj:'',description:'',website:'',
 instagram:'',website_confirm:'',agreed_to_processing:false
}
export const categoryName=(id:string)=>PARTNER_CATEGORIES.find(c=>c.id===id)?.label||'Serviços pet'
export const instagramLink=(raw:string)=>{
 const clean=raw.trim()
 if(!clean)return ''
 if(/^https:\/\/(www\.)?instagram\.com\/[a-zA-Z0-9_.]+\/?(?:\?.*)?$/i.test(clean))return clean
 if(/^@?[a-zA-Z0-9_.]{1,30}$/.test(clean))return 'https://www.instagram.com/'+clean.replace(/^@/,'')+'/'
 return ''
}
export const websiteLink=(raw:string)=>{
 try{const uri=new URL(raw);return ['https:','http:'].includes(uri.protocol)?uri.toString():''}catch{return ''}
}
