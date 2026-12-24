with Admission; use Admission;
with Ada.Text_IO;
procedure Main is
   Used : Count := 0;
   Accepted : Boolean;
begin
   Admit (Used, 1, 1, Accepted);
   pragma Assert (Used = 1 and Accepted);
   Admit (Used, 1, 1, Accepted);
   pragma Assert (Used = 1 and not Accepted);
   Ada.Text_IO.Put_Line ("SPARK admission examples passed");
end Main;
