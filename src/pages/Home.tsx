import { useNavigate } from "react-router-dom";
import { useTenantPath } from "@/hooks/useTenantPath";
import { useUserPermissions } from "@/hooks/useUserPermissions";
import { Home as HomeIcon } from "lucide-react";
import { HOME_CATEGORIES } from "./home/homeCategories";

export default function Home() {
  const navigate = useNavigate();
  const { buildPath } = useTenantPath();
  const { hasPermission } = useUserPermissions();

  const canAccess = (permission?: string) => {
    if (!permission) {
      return true;
    }
    return hasPermission(permission);
  };

  const handleNavigate = (route: string) => {
    navigate(buildPath(route));
  };

  return (
    <div className="p-6 max-w-7xl mx-auto" dir="rtl">
      <div className="mb-8">
        <div className="flex items-center gap-3 mb-2">
          <div className="p-2 bg-primary/10 rounded-lg">
            <HomeIcon className="h-6 w-6 text-primary" />
          </div>
          <div>
            <h1 className="text-2xl font-bold">ברוכים הבאים</h1>
            <p className="text-muted-foreground text-sm">בחר מודול להתחלה</p>
          </div>
        </div>
      </div>

      <div className="space-y-10">
        {HOME_CATEGORIES.map((category) => {
          const CategoryIcon = category.icon;
          const accessibleModules = category.modules.filter((m) =>
            canAccess(m.permission),
          );
          if (accessibleModules.length === 0) {
            return null;
          }

          return (
            <div key={category.id}>
              <div className="flex items-center gap-2 mb-4">
                <div
                  className={`p-1.5 rounded-md bg-gradient-to-br ${category.color} border`}
                >
                  <CategoryIcon className="h-4 w-4" />
                </div>
                <h2 className="text-lg font-semibold">{category.label}</h2>
                <div className="flex-1 h-px bg-border mr-2" />
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-3">
                {accessibleModules.map((module) => {
                  const ModuleIcon = module.icon;
                  return (
                    <button
                      key={module.key}
                      type="button"
                      onClick={() => handleNavigate(module.route)}
                      className="group flex flex-col items-center gap-2 p-4 rounded-xl border bg-card hover:bg-accent/50 hover:border-primary/30 hover:shadow-md transition-all duration-200 text-center"
                    >
                      <div
                        className={`p-2.5 rounded-lg ${module.color} group-hover:scale-110 transition-transform duration-200`}
                      >
                        <ModuleIcon className="h-5 w-5" />
                      </div>
                      <div>
                        <p className="text-sm font-medium leading-tight">
                          {module.label}
                        </p>
                        <p className="text-xs text-muted-foreground mt-0.5 leading-tight line-clamp-2 hidden sm:block">
                          {module.description}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
