import React from 'react';
import { Bus, MapPin, Phone, Mail, ShieldCheck } from 'lucide-react';

export default function Footer() {
  return (
    <footer className="bg-navy-950 text-slate-400 border-t border-navy-800 text-sm mt-auto">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8 mb-8">
          {/* Col 1: University Campus Identity */}
          <div>
            <div className="flex items-center gap-2 text-white font-semibold text-base mb-3">
              <Bus className="w-5 h-5 text-kleRed" />
              <span>KLE Technological University</span>
            </div>
            <p className="text-xs text-slate-400 leading-relaxed mb-3">
              Dr. M. S. Sheshgiri Campus, Udyambag, Belagavi – 590008, Karnataka, India.
              Automated bus seating and timetable slot management infrastructure.
            </p>
            <div className="text-xs text-slate-400">
              Department of Computer Science &amp; Engineering
            </div>
          </div>

          {/* Col 2: Transport Desk Contact */}
          <div>
            <h4 className="text-white text-xs font-semibold uppercase tracking-wider mb-3">
              Transport Helpdesk &amp; Security
            </h4>
            <ul className="space-y-2 text-xs">
              <li className="flex items-center gap-2">
                <MapPin className="w-3.5 h-3.5 text-red-400 shrink-0" />
                <span>Transport Cell, Main Administrative Block, Campus Ground Floor</span>
              </li>
              <li className="flex items-center gap-2">
                <Phone className="w-3.5 h-3.5 text-red-400 shrink-0" />
                <span>+91 831 244 1900 / Ext: 312</span>
              </li>
              <li className="flex items-center gap-2">
                <Mail className="w-3.5 h-3.5 text-red-400 shrink-0" />
                <span>transport.belagavi@kletech.ac.in</span>
              </li>
            </ul>
          </div>

          {/* Col 3: Operational Notes */}
          <div>
            <h4 className="text-white text-xs font-semibold uppercase tracking-wider mb-3">
              Operational Guidelines
            </h4>
            <p className="text-xs leading-relaxed text-slate-400 mb-2">
              Buses operate across 8 designated city routes (R1 to R8). Trip 05 operates strictly on Saturdays as an afternoon return service.
            </p>
            <div className="flex items-center gap-1.5 text-xs text-emerald-400 bg-emerald-950/40 border border-emerald-800/60 p-2 rounded">
              <ShieldCheck className="w-4 h-4 shrink-0" />
              <span>Official University Schedule strictly enforced.</span>
            </div>
          </div>
        </div>

        <div className="pt-6 border-t border-navy-800/80 flex flex-col sm:flex-row justify-between items-center text-xs text-slate-500">
          <p>© {new Date().getFullYear()} KLE Technological University. All rights reserved.</p>
          <p className="mt-2 sm:mt-0">Dr. M. S. Sheshgiri Campus, Belagavi</p>
        </div>
      </div>
    </footer>
  );
}

