import type {ComponentProps} from "react";
/** Every page is a finished file, so links are ordinary page loads. */
export default function AppLink({href,children,...props}:Omit<ComponentProps<"a">,"href">&{href:string}){
 return <a {...props} href={href}>{children}</a>;
}
