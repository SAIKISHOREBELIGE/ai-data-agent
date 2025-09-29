import React from 'react';
import { Video as LucideIcon } from 'lucide-react';

interface QuickAction {
  label: string;
  query: string;
  icon: LucideIcon;
}

interface QuickActionsProps {
  actions: QuickAction[];
  onActionClick: (query: string) => void;
}

export const QuickActions: React.FC<QuickActionsProps> = ({
  actions,
  onActionClick
}) => {
  return (
    <div className="space-y-3">
      <p className="text-sm font-medium text-gray-700">Quick Actions:</p>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {actions.map((action, index) => {
          const Icon = action.icon;
          return (
            <button
              key={index}
              onClick={() => onActionClick(action.query)}
              className="flex items-center space-x-3 p-3 text-left border border-gray-200 rounded-lg hover:border-blue-300 hover:bg-blue-50 transition-colors"
            >
              <Icon className="h-5 w-5 text-blue-600" />
              <span className="text-sm text-gray-700">{action.label}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
};