import pglast, sys
sql=open(sys.argv[1],encoding='utf8').read(); bs=sql.encode('utf8')
st=pglast.parse_sql(sql); n=0
for s in st:
    x=s.stmt
    if type(x).__name__=='CreateFunctionStmt':
        lang=[o.arg.sval for o in x.options if o.defname=='language'][0]
        if lang=='plpgsql':
            end=s.stmt_location+s.stmt_len if s.stmt_len else len(bs)
            try: pglast.parse_plpgsql(bs[s.stmt_location:end].decode('utf8')); n+=1
            except Exception as e: print('PLPGSQL FAIL', bs[s.stmt_location:s.stmt_location+90].decode('utf8','ignore').replace('\n',' '), e)
print(len(st),'statements parsed;',n,'plpgsql functions parsed')
