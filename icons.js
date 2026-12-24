import {Hotel, Sun, Moon, Search, Globe, CircleHelp, LayoutGrid, Accessibility, ChevronRight, ChevronDown, MapPin, X, RotateCcw, RotateCw, Plus, Minus, LocateFixed, Maximize, Minimize, Layers, Box, ArrowLeft, CornerUpRight, Navigation, Info, Cross, Footprints, Check, Route, Map, Compass, Move, Mouse, Undo2, Bookmark, BookmarkCheck, Share2, CarFront, SquareParking, Elevator, StairsArrowUpRight, Droplets, BusFront, Layers3, MapPinned, ArrowUpDown, ListFilter, Ruler, Link, Trash2, ChevronUp, CircleDot, LocateOff, ArrowUpRight, ExternalLink, RefreshCw, GlassWater, Landmark, Star} from 'lucide'
const icons={Hotel,Sun,Moon,Search,Globe,CircleHelp,LayoutGrid,Accessibility,ChevronRight,ChevronDown,MapPin,X,RotateCcw,RotateCw,Plus,Minus,LocateFixed,Maximize,Minimize,Layers,Box,ArrowLeft,CornerUpRight,Navigation,Info,Cross,Footprints,Check,Route,Map,Compass,Move,Mouse,Undo2, Bookmark, BookmarkCheck, Share2, CarFront, SquareParking, Elevator, StairsArrowUpRight, Droplets, BusFront, Layers3, MapPinned, ArrowUpDown, ListFilter, Ruler, Link, Trash2, ChevronUp, CircleDot, LocateOff, ArrowUpRight, ExternalLink, RefreshCw, GlassWater, Landmark, Star}
const drawings={
 Escalator:'<circle cx="8" cy="4" r="1.55"/><path d="M8 8v5m-2 1H4a2.5 2.5 0 0 0 0 5h3q1 0 2-1l9-9h2a2.5 2.5 0 0 0 0-5h-3q-1 0-2 1L6 14Zm9 7 6-6m-5 0h5v5"/>',
 Gate:'<path d="M2 21h20M4 21V6h16v15M3 6V3m18 3V3M7 21v-5c0-3 2-5 5-7 3 2 5 4 5 7v5M8 6V4h8v2"/>',
 Mosque:'<path d="M2 21h20M3 21V7h3v14m-3-14L4.5 3 6 7m2 14v-7h13v7M8 14c0-5 5-5 6.5-9 2 4 6.5 4 6.5 9M13 21v-2q1.5-4 3 0v2M14.5 5V3"/>',
 Drop:'<path d="M12 2c-2 4-7.2 8.2-7.2 12.6a7.2 7.2 0 0 0 14.4 0C19.2 10.2 14 6 12 2Z M8.5 14.5q0 3 3 3.5"/>',
 People:'<circle cx="5.6" cy="4.2" r="1.6"/><circle cx="18.4" cy="4.2" r="1.6"/><path d="M2.5 14V9q3-2 6 0v5M4.5 12v9M6.6 12v9M12 3v18m3-6 2-7h3l2 7h-7m2.5 0v6m2-6v6"/>',
 Kaaba:'<path d="M2 6 12 2l10 4v13l-10 4-10-4Z" fill="currentColor"/><path stroke="white" d="m2 10 10 4 10-4m-10 4v8"/>',
 Directions:'<path fill="currentColor" d="M11 2Q12 1 13 2L22 11Q23 12 22 13L13 22Q12 23 11 22L2 13Q1 12 2 11Z"/><path stroke="#066551" d="M8 15v-4h8m-2-2 2 2-2 2"/>'
}
export function ic(name,size=21){
 let nodes=drawings[name]||icons[name].map(([tag,attrs])=>'<'+tag+' '+Object.entries(attrs).map(([k,v])=>k+'="'+v+'"').join(' ')+'/>').join('')
 return '<svg aria-hidden="true" width="'+size+'" height="'+size+'" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.8" fill="none" stroke-linecap="round" stroke-linejoin="round">'+nodes+'</svg>'
}
