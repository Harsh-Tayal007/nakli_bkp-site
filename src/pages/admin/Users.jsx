import { useState, useEffect } from "react";
import { databases } from "@/lib/appwrite";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Search, Shield, UserX, Loader2, Award } from "lucide-react";

const DATABASE_ID = "nakli_bkp_db";
const COLLECTION_ID = "users";

export function Users() {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [savingUserId, setSavingUserId] = useState(null);
  const [searchQuery, setSearchQuery] = useState("");

  const fetchUsers = async () => {
    try {
      setLoading(true);
      const res = await databases.listDocuments(DATABASE_ID, COLLECTION_ID);
      setUsers(res.documents);
    } catch (err) {
      console.error("Failed to fetch users:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    fetchUsers();
  }, []);

  const handleRoleChange = async (docId, newRole) => {
    try {
      setSavingUserId(docId);
      await databases.updateDocument(DATABASE_ID, COLLECTION_ID, docId, {
        role: newRole,
      });
      setUsers(users.map((u) => (u.$id === docId ? { ...u, role: newRole } : u)));
    } catch (err) {
      console.error("Failed to update role:", err);
      alert("Failed to update role: " + err.message);
    } finally {
      setSavingUserId(null);
    }
  };

  const handleDeleteUser = async (docId) => {
    if (!confirm("Are you sure you want to delete this user profile document? This will remove their tags, bio, and social settings.")) return;
    try {
      setSavingUserId(docId);
      await databases.deleteDocument(DATABASE_ID, COLLECTION_ID, docId);
      setUsers(users.filter((u) => u.$id !== docId));
    } catch (err) {
      console.error("Failed to delete user profile:", err);
      alert("Failed to delete user profile: " + err.message);
    } finally {
      setSavingUserId(null);
    }
  };

  const filteredUsers = users.filter((u) => {
    const query = searchQuery.toLowerCase();
    return (
      (u.username && u.username.toLowerCase().includes(query)) ||
      (u.role && u.role.toLowerCase().includes(query)) ||
      (u.user_id && u.user_id.toLowerCase().includes(query))
    );
  });

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-heading mb-2">User Management</h1>
          <p className="text-muted-foreground">Manage user profile settings, update roles/tags, or delete profiles.</p>
        </div>
      </div>

      <div className="bg-card rounded-xl border border-border overflow-hidden">
        <div className="p-4 border-b border-border flex items-center gap-4 bg-muted/20">
          <div className="relative flex-1 max-w-sm">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input 
              className="pl-9" 
              placeholder="Search by username or role..." 
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>
        </div>

        {loading ? (
          <div className="p-12 flex justify-center items-center">
            <Loader2 className="h-8 w-8 text-primary animate-spin" />
          </div>
        ) : filteredUsers.length === 0 ? (
          <div className="p-12 text-center text-muted-foreground">
            {searchQuery ? "No matching users found." : "No registered user profiles found."}
          </div>
        ) : (
          <div className="divide-y divide-border">
            {filteredUsers.map((u) => (
              <div key={u.$id} className="p-4 flex flex-col md:flex-row md:items-center justify-between gap-4 hover:bg-muted/30 transition-colors">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-full bg-primary/10 border border-primary/20 flex items-center justify-center text-primary font-bold">
                    {u.username ? u.username[0].toUpperCase() : "U"}
                  </div>
                  <div>
                    <p className="font-semibold text-lg flex items-center gap-2">
                      @{u.username}
                      <span className="text-xs font-normal text-muted-foreground font-mono">({u.user_id})</span>
                    </p>
                    <p className="text-sm text-muted-foreground">
                      Joined {u.join_date ? new Date(u.join_date).toLocaleDateString() : "unknown date"}
                    </p>
                  </div>
                </div>
                
                <div className="flex items-center gap-3 self-end md:self-auto">
                  {savingUserId === u.$id && <Loader2 className="h-4 w-4 text-primary animate-spin mr-2" />}
                  
                  <select 
                    value={u.role || "user"}
                    onChange={(e) => handleRoleChange(u.$id, e.target.value)}
                    disabled={savingUserId === u.$id}
                    className="flex h-9 rounded-md border border-border bg-background px-3 py-1 text-sm outline-none focus:ring-2 focus:ring-primary disabled:opacity-50"
                  >
                    <option value="super_admin">Super Admin</option>
                    <option value="moderator">Moderator</option>
                    <option value="contributor">Contributor</option>
                    <option value="user">BKP Member</option>
                  </select>
                  
                  <Button 
                    variant="outline" 
                    size="icon" 
                    title="Promote/Verify Contributor"
                    disabled={savingUserId === u.$id}
                    onClick={() => handleRoleChange(u.$id, "contributor")}
                  >
                    <Award className="h-4 w-4 text-amber-500" />
                  </Button>

                  <Button 
                    variant="outline" 
                    size="icon" 
                    title="Promote Moderator"
                    disabled={savingUserId === u.$id}
                    onClick={() => handleRoleChange(u.$id, "moderator")}
                  >
                    <Shield className="h-4 w-4 text-secondary" />
                  </Button>
                  
                  <Button 
                    variant="destructive" 
                    size="icon" 
                    title="Delete Profile document"
                    disabled={savingUserId === u.$id}
                    onClick={() => handleDeleteUser(u.$id)}
                  >
                    <UserX className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
