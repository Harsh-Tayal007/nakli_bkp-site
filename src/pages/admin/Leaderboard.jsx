import { useState, useEffect } from "react";
import { databases } from "@/lib/appwrite";
import { Query } from "appwrite";
import { PageSpinner } from "@/components/ui/PageSpinner";
import { useToast } from "@/context/ToastContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { getRank } from "@/lib/xp";
import { Search, Trophy, Edit2, AlertCircle } from "lucide-react";

const DATABASE_ID = import.meta.env.VITE_APPWRITE_DATABASE_ID || "nakli_bkp_db";
const COLLECTION_USERS = import.meta.env.VITE_APPWRITE_COLLECTION_USERS || "users";

export function AdminLeaderboard() {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const { showSuccess, showError } = useToast();

  const [editingUserId, setEditingUserId] = useState(null);
  const [editXpAmount, setEditXpAmount] = useState(0);
  const [saving, setSaving] = useState(false);

  const fetchUsers = async () => {
    try {
      const response = await databases.listDocuments(
        DATABASE_ID,
        COLLECTION_USERS,
        [
          Query.orderDesc("xp"),
          Query.limit(100)
        ]
      );
      setUsers(response.documents);
    } catch (err) {
      console.error(err);
      showError("Failed to load users for leaderboard admin.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchUsers();
  }, []);

  const handleSaveXp = async (userId) => {
    setSaving(true);
    try {
      const newRank = getRank(editXpAmount);
      await databases.updateDocument(DATABASE_ID, COLLECTION_USERS, userId, {
        xp: editXpAmount,
        rank: newRank.label
      });
      showSuccess("User XP and Rank updated successfully.");
      setEditingUserId(null);
      fetchUsers(); // Refresh
    } catch (err) {
      console.error(err);
      showError("Failed to update XP.");
    } finally {
      setSaving(false);
    }
  };

  const filteredUsers = users.filter(u => 
    (u.name && u.name.toLowerCase().includes(searchTerm.toLowerCase())) ||
    (u.username && u.username.toLowerCase().includes(searchTerm.toLowerCase())) ||
    (u.email && u.email.toLowerCase().includes(searchTerm.toLowerCase()))
  );

  if (loading) return <PageSpinner />;

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-heading font-black flex items-center gap-2">
            <Trophy className="h-8 w-8 text-primary" /> Leaderboard Admin
          </h1>
          <p className="text-muted-foreground mt-1">Manage user XP, ranks, and streaks.</p>
        </div>
      </div>

      <div className="bg-card border border-border rounded-xl p-4 md:p-6 shadow-sm space-y-6">
        
        <div className="relative max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input 
            type="text" 
            placeholder="Search users..." 
            className="pl-9"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="text-xs text-muted-foreground uppercase bg-muted/50 border-y border-border">
              <tr>
                <th className="px-4 py-3 font-medium">Rank</th>
                <th className="px-4 py-3 font-medium">User</th>
                <th className="px-4 py-3 font-medium">Title</th>
                <th className="px-4 py-3 font-medium">Streak</th>
                <th className="px-4 py-3 font-medium text-right">Total XP</th>
                <th className="px-4 py-3 font-medium text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {filteredUsers.map((user, idx) => {
                const rankObj = getRank(user.xp || 0);
                const isEditing = editingUserId === user.$id;

                return (
                  <tr key={user.$id} className="hover:bg-muted/30 transition-colors">
                    <td className="px-4 py-4 font-bold text-muted-foreground">#{idx + 1}</td>
                    <td className="px-4 py-4">
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-full overflow-hidden border border-border shrink-0">
                          {user.avatar_url ? (
                            <img src={user.avatar_url} alt="" className="w-full h-full object-cover" />
                          ) : (
                            <div className="w-full h-full bg-primary/20 text-primary flex items-center justify-center font-bold">
                              {user.name?.charAt(0).toUpperCase()}
                            </div>
                          )}
                        </div>
                        <div>
                          <p className="font-bold">{user.username || user.name}</p>
                          <p className="text-xs text-muted-foreground">{user.email}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-4 font-medium" style={{ color: rankObj.color }}>
                      {user.rank || rankObj.label}
                    </td>
                    <td className="px-4 py-4">
                      <span className="bg-orange-500/10 text-orange-500 px-2 py-1 rounded-md text-xs font-bold border border-orange-500/20">
                        {user.streak_days || 0} 🔥
                      </span>
                    </td>
                    <td className="px-4 py-4 text-right">
                      {isEditing ? (
                        <Input 
                          type="number" 
                          className="w-24 ml-auto text-right"
                          value={editXpAmount}
                          onChange={(e) => setEditXpAmount(parseInt(e.target.value) || 0)}
                        />
                      ) : (
                        <span className="font-bold">{user.xp || 0}</span>
                      )}
                    </td>
                    <td className="px-4 py-4 text-right">
                      {isEditing ? (
                        <div className="flex items-center justify-end gap-2">
                          <Button size="sm" variant="outline" onClick={() => setEditingUserId(null)} disabled={saving}>
                            Cancel
                          </Button>
                          <Button size="sm" onClick={() => handleSaveXp(user.$id)} disabled={saving}>
                            {saving ? "Saving..." : "Save"}
                          </Button>
                        </div>
                      ) : (
                        <Button 
                          size="sm" 
                          variant="ghost" 
                          onClick={() => {
                            setEditingUserId(user.$id);
                            setEditXpAmount(user.xp || 0);
                          }}
                        >
                          <Edit2 className="h-4 w-4 mr-2" /> Edit XP
                        </Button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>

          {filteredUsers.length === 0 && (
            <div className="text-center py-12 text-muted-foreground">
              <AlertCircle className="h-8 w-8 mx-auto mb-3 opacity-50" />
              No users match your search.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
