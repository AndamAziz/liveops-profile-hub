import { createFileRoute } from '@tanstack/react-router';
import { Login } from '@/components/login';
import { pageHead } from '@/lib/validation';
export const Route=createFileRoute('/auth')({validateSearch:(search:Record<string,unknown>):{denied?:boolean}=>(search['denied']===true || search['denied']==='true'?{denied:true}:{}),head:()=>pageHead('Administrator sign in','Sign in to the restricted Kurd Tik administration console.'),component:Auth});
function Auth(){const {denied}=Route.useSearch();return <Login denied={denied===true}/>;}
